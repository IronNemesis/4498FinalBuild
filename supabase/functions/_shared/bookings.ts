import type { DB, Lesson, Result } from './domain/types.ts'
import type { BookingInput } from './domain/ops.ts'
import * as ops from './domain/ops.ts'
import { withDatabase } from './domain/store.ts'
import { dayKey, toHM, combine } from './domain/time.ts'
export type SessionLesson = Lesson & { components?: BookingInput[] }
function original(l: Lesson): BookingInput {
  return {
    bookingNumber: l.bookingNumber,
    date: dayKey(l.start),
    startTime: toHM(l.start),
    durationMin: Math.round((l.end - l.start) / 60000),
    type: l.type,
    location: l.location,
    groupSize: l.groupSize,
    clients: l.clients,
    contact: l.contact || { name: '', phone: '', email: '' },
    customerNotes: l.customerNotes,
  }
}
const openGroup = (b: BookingInput) => b.type === 'Group Lesson'
const key = (b: BookingInput) => [b.type, b.date, b.startTime, b.durationMin, b.location].join('|')
function aggregate(l: SessionLesson, components: BookingInput[]): BookingInput {
  return {
    ...components[0],
    bookingNumber: l.bookingNumber,
    groupSize: components.reduce((n, b) => n + b.groupSize, 0),
    clients: components.flatMap((b) => b.clients),
    customerNotes: components
      .map((b) => `Booking #${b.bookingNumber}: ${b.customerNotes}`)
      .join('\n'),
  }
}
/** Booking events preserve individual bookings while staffing operates on combined sessions. */
export function applyBookingEvent(
  source: DB,
  action: string,
  value: BookingInput | string,
): { db: DB; result: Result<unknown> } {
  if (source.demo.fareHarborApiDown)
    return {
      db: source,
      result: {
        ok: false,
        error:
          'Simulated FareHarbor API unavailable. The event was not applied. Retry when service is restored; there is no email fallback.',
      },
    }
  let db = structuredClone(source)
  const lessons = () => db.lessons as SessionLesson[]
  for (const l of lessons()) if (!l.components) l.components = [original(l)]
  const input = typeof value === 'string' ? null : value
  const number = input?.bookingNumber || String(value)
  const old = lessons().find(
    (l) => !l.cancelled && l.components!.some((b) => b.bookingNumber === number),
  )
  const run = (fn: () => Result<unknown>) => {
    const out = withDatabase(db, fn)
    db = out.db
    return out.result
  }
  const failure = (error: string) => ({ db: source, result: { ok: false as const, error } })
  if (action !== 'importBooking' && !old)
    return failure('Booking number not found. No session was changed.')
  if (
    input &&
    (!input.bookingNumber.trim() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
      !/^\d{2}:\d{2}$/.test(input.startTime) ||
      !Number.isFinite(input.groupSize) ||
      input.groupSize < 1 ||
      !Number.isFinite(input.durationMin) ||
      input.durationMin <= 0)
  )
    return failure('Booking number, valid date/time, positive duration and headcount are required.')
  if (input) {
    let valid = false
    try {
      const start = combine(input.date, input.startTime)
      valid =
        Number.isFinite(start) && dayKey(start) === input.date && toHM(start) === input.startTime
    } catch {
      valid = false
    }
    if (
      !valid ||
      !Number.isInteger(input.groupSize) ||
      input.groupSize > 100 ||
      !Number.isInteger(input.durationMin) ||
      input.durationMin > 480
    )
      return failure(
        'Use a real school date/time, a whole-number headcount of 1–100, and a duration of 1–480 minutes.',
      )
  }
  if (old && old.start <= Date.now() + db.demo.clockOffset)
    return failure('This lesson has already started. Review the booking manually.')
  if (old && input) {
    const existing = old.components!.find((b) => b.bookingNumber === number)
    if (JSON.stringify(existing) === JSON.stringify(input))
      return {
        db: source,
        result: {
          ok: true,
          value: { lessonId: old.id, updated: false },
          message: 'Duplicate event ignored. No new session or notification was created.',
        },
      }
  }
  if (old && input && key(old.components![0]) === key(input)) {
    const components = old.components!.map((b) => (b.bookingNumber === number ? input : b))
    const result = run(() => ops.changeBooking(aggregate(old, components)))
    if (!result.ok) return { db: source, result }
    lessons().find((l) => l.id === old.id)!.components = components
    return {
      db,
      result: {
        ok: true,
        value: { lessonId: old.id, updated: true },
        message: 'Booking updated within its lesson session.',
      },
    }
  }
  if (old) {
    const components = old.components!.filter((b) => b.bookingNumber !== number)
    let result: Result<unknown>
    if (!components.length) result = run(() => ops.cancelBookingFromFareHarbor(old.bookingNumber))
    else result = run(() => ops.changeBooking(aggregate(old, components)))
    if (!result.ok) return { db: source, result }
    const previous = lessons().find((l) => l.id === old.id)!
    previous.components = components
    if (!components.length && input) previous.bookingNumber += ' (previous session)'
    if (!input)
      return {
        db,
        result: {
          ok: true,
          value: null,
          message: 'Booking cancelled; remaining session headcount and positions updated.',
        },
      }
  }
  if (!input) return failure('Missing booking details.')
  const target = openGroup(input)
    ? lessons().find(
        (l) =>
          !l.cancelled &&
          !l.missingFields.length &&
          l.components!.length &&
          openGroup(l.components![0]) &&
          key(l.components![0]) === key(input),
      )
    : undefined
  if (target) {
    const components = [...target.components!, input]
    const result = run(() => ops.changeBooking(aggregate(target, components)))
    if (!result.ok) return { db: source, result }
    lessons().find((l) => l.id === target.id)!.components = components
    return {
      db,
      result: {
        ok: true,
        value: { lessonId: target.id, updated: true },
        message: 'Open-group booking joined the matching session; staffing ratio recalculated.',
      },
    }
  }
  const result = run(() => ops.importBooking(input))
  if (!result.ok) return { db: source, result }
  const id = (result.value as { lessonId: string }).lessonId
  lessons().find((l) => l.id === id)!.components = [input]
  return { db, result }
}
