import test from 'node:test'
import assert from 'node:assert/strict'
import { seed } from '../supabase/functions/_shared/domain/seed.ts'
import {
  acceptanceDeadline,
  checkFree,
  preferenceMismatches,
} from '../supabase/functions/_shared/domain/rules.ts'
import { HOUR, combine, dayKey, toHM } from '../supabase/functions/_shared/domain/time.ts'
import { applyBookingEvent } from '../supabase/functions/_shared/bookings.ts'
import { validateProposal, candidatesFor } from '../supabase/functions/_shared/staffing.ts'
import { withDatabase } from '../supabase/functions/_shared/domain/store.ts'
import { assignLesson, acceptLesson } from '../supabase/functions/_shared/domain/ops.ts'
const now = combine('2026-12-09', '15:00')
const booking = (
  number: string,
  size = 3,
  type: 'Group Lesson' | 'Private Group' = 'Group Lesson',
) => ({
  bookingNumber: number,
  date: '2027-01-10',
  startTime: '09:00',
  durationMin: 120,
  type,
  location: 'Pismo Beach',
  groupSize: size,
  clients: Array.from({ length: size }, (_, i) => ({
    firstName: `Student${i}`,
    lastName: number,
    age: 11,
    skillLevel: 'Beginner' as const,
  })),
  contact: { name: 'Test', email: 'test@example.com', phone: '' },
  customerNotes: '',
})
test('school time is identical on a UTC server and a Pacific browser, including DST', () => {
  assert.equal(toHM(combine('2026-12-11', '09:00')), '09:00')
  assert.equal(new Date(combine('2026-12-11', '09:00')).toISOString(), '2026-12-11T17:00:00.000Z')
  assert.equal(new Date(combine('2026-07-11', '09:00')).toISOString(), '2026-07-11T16:00:00.000Z')
  assert.equal(dayKey(combine('2026-12-11', '00:15')), '2026-12-11')
})
test('acceptance retains original 24h-before-start and two-hour late window', () => {
  assert.equal(acceptanceDeadline(now + 48 * HOUR, now), now + 24 * HOUR)
  assert.equal(acceptanceDeadline(now + 5 * HOUR, now), now + 2 * HOUR)
  assert.equal(acceptanceDeadline(now + HOUR, now), now + HOUR)
})
test('compatible group bookings combine and require two instructors at six students', () => {
  let out = applyBookingEvent(seed(now), 'importBooking', booking('N2A'))
  out = applyBookingEvent(out.db, 'importBooking', booking('N2B'))
  assert.equal(out.result.ok, true)
  const l = out.db.lessons.find((l) => l.bookingNumber === 'N2A')!
  assert.equal(l.groupSize, 6)
  assert.equal(l.positions.length, 2)
  assert.equal(out.db.lessons.filter((l) => l.bookingNumber === 'N2B').length, 0)
})
test('private bookings stay separate; location and duration separate group sessions', () => {
  let db = seed(now)
  for (const b of [
    booking('A', 3, 'Private Group'),
    booking('B', 3, 'Private Group'),
    booking('C'),
    { ...booking('D'), location: 'Avila Beach' },
    { ...booking('E'), durationMin: 60 },
  ])
    db = applyBookingEvent(db, 'importBooking', b).db
  assert.equal(
    db.lessons.filter((l) => ['A', 'B', 'C', 'D', 'E'].includes(l.bookingNumber)).length,
    5,
  )
})
test('duplicate booking event produces no extra session or notification', () => {
  const first = applyBookingEvent(seed(now), 'importBooking', booking('DUP'))
  const second = applyBookingEvent(first.db, 'importBooking', booking('DUP'))
  assert.deepEqual(second.db, first.db)
})
test('cancelling one group booking retains other bookings and recalculates staffing', () => {
  let db = applyBookingEvent(seed(now), 'importBooking', booking('A')).db
  db = applyBookingEvent(db, 'importBooking', booking('B')).db
  const out = applyBookingEvent(db, 'cancelBookingFromFareHarbor', 'B')
  const l = out.db.lessons.find((l) => l.bookingNumber === 'A')!
  assert.equal(l.groupSize, 3)
  assert.equal(l.positions.length, 1)
  assert.equal(l.cancelled, null)
})
test('rescheduling a component moves only that booking to a separate session', () => {
  let db = applyBookingEvent(seed(now), 'importBooking', booking('A')).db
  db = applyBookingEvent(db, 'importBooking', booking('B')).db
  const out = applyBookingEvent(db, 'changeBooking', { ...booking('B'), startTime: '13:00' })
  assert.equal(out.result.ok, true)
  assert.equal(out.db.lessons.find((l) => l.bookingNumber === 'A')!.groupSize, 3)
  assert.equal(out.db.lessons.find((l) => l.bookingNumber === 'B')!.groupSize, 3)
})
test('daily maximum remains a preference rather than an eligibility limit', () => {
  const db = seed(now),
    l = db.lessons.find(
      (l) => l.positions.some((p) => p.state === 'unassigned') && !l.missingFields.length,
    )!
  const u = db.users.find((u) => u.role === 'instructor')!
  u.availability = Array.from({ length: 7 }, () => [{ start: '00:00', end: '23:59' }])
  u.preferences.maxLessonsPerDay = 1
  const earlier = {
    ...structuredClone(l),
    id: 'earlier-workload',
    start: l.start - 3 * HOUR,
    end: l.start - HOUR,
    positions: [{ ...l.positions[0], instructorId: u.id, state: 'accepted' as const }],
  }
  db.lessons = [l, earlier]
  assert.equal(checkFree(db, u, l.start, l.end, l.id).ok, true)
  assert.ok(preferenceMismatches(db, u, l).some((m) => m.includes('Most lessons')))
  assert.ok(candidatesFor(db, l).some((c) => c.id === u.id))
})
test('model cannot select an unavailable instructor or duplicate a person across slots', () => {
  const db = seed(now)
  const l = db.lessons.find(
    (l) => l.groupSize > 5 && l.positions.every((p) => p.state === 'unassigned'),
  )!
  assert.throws(() =>
    validateProposal(db, l, {
      recommendations: [
        { positionId: l.positions[0].id, instructorId: 'invented', reason: 'x', tradeoff: '' },
      ],
      summary: 'x',
      memoryUsed: [],
      needsReview: true,
      question: null,
    }),
  )
  const candidates = candidatesFor(db, l)
  assert.ok(candidates.length)
  assert.throws(() =>
    validateProposal(db, l, {
      recommendations: l.positions.map((p) => ({
        positionId: p.id,
        instructorId: candidates[0].id,
        reason: 'x',
        tradeoff: '',
      })),
      summary: 'x',
      memoryUsed: [],
      needsReview: true,
      question: null,
    }),
  )
})
test('assignment approval and instructor acceptance remain distinct', () => {
  const db = seed(now)
  // Operations read the wall clock plus the demo offset; pin it to the seeded date.
  db.demo.clockOffset = now - Date.now()
  const l = db.lessons.find(
    (l) => l.positions.some((p) => p.state === 'unassigned') && !l.missingFields.length,
  )!
  const c = candidatesFor(db, l)[0]
  assert.ok(c)
  const slot = l.positions.find((p) => p.state === 'unassigned')!
  const assigned = withDatabase(db, () => assignLesson(l.id, { [slot.id]: c.id }, l.version))
  assert.equal(assigned.result.ok, true)
  assert.equal(assigned.db.lessons.find((x) => x.id === l.id)!.positions[0].state, 'assigned')
  const accepted = withDatabase(assigned.db, () => acceptLesson(l.id, c.id))
  assert.equal(accepted.result.ok, true, JSON.stringify(accepted.result))
  assert.equal(accepted.db.lessons.find((x) => x.id === l.id)!.positions[0].state, 'accepted')
})
test('malformed date, time, fractional headcount and oversized sessions never change state', () => {
  const db = seed(now)
  for (const input of [
    { ...booking('BAD'), date: '2026-99-99' },
    { ...booking('BAD'), startTime: '29:00' },
    { ...booking('BAD'), groupSize: 1.5 },
    { ...booking('BAD'), groupSize: 101 },
    { ...booking('BAD'), durationMin: 999 },
  ]) {
    const out = applyBookingEvent(db, 'importBooking', input)
    assert.equal(out.result.ok, false)
    assert.deepEqual(out.db, db)
  }
})
test('API outage holds incoming events; no email fallback is invented', () => {
  const db = seed(now)
  db.demo.fareHarborApiDown = true
  const out = applyBookingEvent(db, 'importBooking', booking('DOWN'))
  assert.equal(out.result.ok, false)
  assert.deepEqual(out.db, db)
})
test('declined and expired instructors are excluded from fresh AI suggestions', () => {
  const db = seed(now),
    l = db.lessons.find(
      (l) => l.positions.some((p) => p.state === 'unassigned') && !l.missingFields.length,
    )!
  const first = candidatesFor(db, l)[0]
  assert.ok(first)
  l.releases.push({ instructorId: first.id, at: now, reason: 'Instructor declined' })
  assert.ok(candidatesFor(db, l).every((c) => c.id !== first.id))
  l.releases[0].reason = 'Not accepted in time'
  assert.ok(candidatesFor(db, l).every((c) => c.id !== first.id))
})

test('repeated grading fixtures find genuine free slots rather than bypassing conflicts', async () => {
  const { fixtureSlot, fixtures } = await import('../supabase/functions/_shared/fixtures.ts')
  const db = seed(now)
  const spec = fixtures.find((c) => c.id === 'N1')!
  const first = fixtureSlot(db, spec, now)
  assert.ok(first)
  const start = combine(first.date, first.startTime)
  const template = db.lessons[0]
  for (const u of db.users.filter((u) => u.role === 'instructor'))
    db.lessons.push({
      ...structuredClone(template),
      id: 'busy-' + u.id,
      start,
      end: start + 2 * HOUR,
      cancelled: null,
      positions: [
        {
          id: 'p-' + u.id,
          instructorId: u.id,
          state: 'accepted',
          deadline: null,
          assignedAt: now,
          acceptedAt: now,
          notificationFailed: false,
        },
      ],
    })
  const next = fixtureSlot(db, spec, now)
  assert.ok(next)
  assert.notEqual(combine(next.date, next.startTime), start)
  assert.ok(
    db.users.some(
      (u) =>
        u.role === 'instructor' &&
        checkFree(
          db,
          u,
          combine(next.date, next.startTime),
          combine(next.date, next.startTime) + 2 * HOUR,
        ).ok,
    ),
  )
})

test('a smaller combined session releases a pending instructor before an accepted instructor', () => {
  let db = applyBookingEvent(seed(now), 'importBooking', booking('REDUCE-A')).db
  db = applyBookingEvent(db, 'importBooking', booking('REDUCE-B')).db
  const l = db.lessons.find((l) => l.bookingNumber === 'REDUCE-A')!
  Object.assign(l.positions[0], {
    instructorId: 'kai',
    state: 'assigned',
    assignedAt: now,
    deadline: l.start - HOUR,
  })
  Object.assign(l.positions[1], {
    instructorId: 'maya',
    state: 'accepted',
    assignedAt: now,
    acceptedAt: now,
  })
  const out = applyBookingEvent(db, 'cancelBookingFromFareHarbor', 'REDUCE-B')
  assert.ok(out.result.ok)
  const kept = out.db.lessons.find((x) => x.id === l.id)!
  assert.equal(kept.positions.length, 1)
  assert.equal(kept.positions[0].instructorId, 'maya')
  assert.ok(
    kept.releases.some((r) => r.instructorId === 'kai' && r.reason === 'Group size reduced'),
  )
})
