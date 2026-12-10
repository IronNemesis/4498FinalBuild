// Every use case that changes data. Each returns a Result the screens display.
import type {
  Client,
  DB,
  Lesson,
  LessonType,
  Position,
  Preferences,
  Result,
  Undo,
  UndoStep,
  User,
  WeeklyAvailability,
} from './types.ts'
import {
  ACCEPT_WINDOW,
  acceptanceDeadline,
  checkFree,
  holds,
  instructorIds,
  instructorsRequired,
  isHeld,
  isOpen,
  owner,
  userById,
} from './rules.ts'
import { deadlineLine, lessonBlock, lessonLine, nextId, sendEmail } from './mail.ts'
import { notifyFreeInstructors } from './scheduler.ts'
import { commit } from './store.ts'
import {
  DAY,
  HOUR,
  MIN,
  combine,
  dayKey,
  fmtDate,
  fmtDateTime,
  fmtRange,
  hmToMin,
  toHM,
} from './time.ts'

const ok = <T = undefined>(value?: T, message?: string): Result<T> => ({
  ok: true,
  value: value as T,
  message,
})
const fail = (
  error: string,
  extra: Partial<Extract<Result, { ok: false }>> = {},
): Result<never> => ({
  ok: false,
  error,
  ...extra,
})

function findLesson(db: DB, id: string) {
  return db.lessons.find((l) => l.id === id)
}

function log(l: Lesson, t: number, by: string, field: string, old: string, nw: string) {
  l.changes.push({ at: t, by, field, old, new: nw })
}

function newPosition(db: DB, state: Position['state']): Position {
  return {
    id: nextId(db, 'p'),
    instructorId: null,
    state,
    deadline: null,
    assignedAt: null,
    acceptedAt: null,
    notificationFailed: false,
  }
}

const names = (db: DB, ids: string[]) =>
  ids.map((id) => userById(db, id)?.name ?? '?').join(', ') || 'None'

/* ───────────────────────── UC-5 Import Booking from FareHarbor ───────────────────────── */

export interface BookingInput {
  bookingNumber: string
  date: string // YYYY-MM-DD
  startTime: string // HH:MM
  durationMin: number
  type: LessonType | ''
  location: string
  groupSize: number
  clients: Client[]
  contact: { name: string; phone: string; email: string }
  customerNotes: string
}

function missingFieldsOf(input: BookingInput): string[] {
  const m: string[] = []
  if (!input.type) m.push('Lesson type')
  if (!input.location) m.push('Meeting location')
  if (!input.groupSize) m.push('Group size')
  if (!input.clients.length || input.clients.some((c) => !c.firstName || !c.lastName))
    m.push('Client names')
  return m
}

export function importBooking(input: BookingInput): Result<{ lessonId: string; updated: boolean }> {
  return commit((db, t) => importInternal(db, t, input))
}

function importInternal(
  db: DB,
  t: number,
  input: BookingInput,
): Result<{ lessonId: string; updated: boolean }> {
  {
    // E1: already imported → treat as an update.
    const existing = db.lessons.find((l) => l.bookingNumber === input.bookingNumber)
    if (existing) {
      const r = applyChange(db, t, existing, input)
      return r.ok ? ok({ lessonId: existing.id, updated: true }, r.message) : r
    }
    const start = combine(input.date, input.startTime)
    const lesson: Lesson = {
      id: nextId(db, 'l'),
      bookingNumber: input.bookingNumber,
      start,
      end: start + input.durationMin * MIN,
      type: (input.type || 'Group Lesson') as LessonType,
      location: input.location,
      clients: input.clients,
      contact: input.contact,
      customerNotes: input.customerNotes,
      groupSize: input.groupSize || input.clients.length || 1,
      positions: [],
      missingFields: missingFieldsOf(input),
      cancelled: null,
      changes: [],
      releases: [],
      notes: [],
      actualStudents: null,
      ownerAlertedAt: null,
      noFreeInstructors: false,
      fareHarborNotUpdated: false,
      source: 'FareHarbor API',
      importedAt: t,
      version: 1,
    }
    const required = instructorsRequired(lesson.groupSize)
    const late = start - t < ACCEPT_WINDOW
    for (let i = 0; i < required; i++)
      lesson.positions.push(newPosition(db, late ? 'available' : 'unassigned'))
    log(lesson, t, 'FareHarbor', 'Booking', '—', `Imported via ${lesson.source}`)
    db.lessons.push(lesson)

    const o = owner(db)
    if (lesson.missingFields.length) {
      sendEmail(
        db,
        o,
        `Booking needs review: #${lesson.bookingNumber}`,
        `A booking was imported but some details are missing or could not be read: ${lesson.missingFields.join(', ')}.\nThe lesson has the status Needs review until you check it.\n\n${lessonBlock(lesson)}`,
        t,
        { lessonId: lesson.id, link: { label: 'Open lesson', path: `/lesson/${lesson.id}` } },
      )
      return ok(
        { lessonId: lesson.id, updated: false },
        'Imported with missing details (Needs review).',
      )
    }
    if (late) notifyFreeInstructors(db, lesson, t)
    sendEmail(
      db,
      o,
      `${late ? '⚠ Late booking' : 'New booking'}: ${lessonLine(lesson)}`,
      `${late ? 'This booking starts in less than 24 hours, so it went straight to the Available lessons for any free instructor to claim.\n\n' : ''}${lessonBlock(lesson)}\n\nStatus: ${late ? 'Available' : 'Unassigned'}\nInstructors required: ${required}`,
      t,
      {
        lessonId: lesson.id,
        link: {
          label: late ? 'Open dashboard' : 'Assign this lesson',
          path: late ? '/dashboard' : `/assign?lesson=${lesson.id}`,
        },
      },
    )
    return ok(
      { lessonId: lesson.id, updated: false },
      late ? 'Late booking: sent straight to Available.' : 'Imported as Unassigned.',
    )
  }
}

/* ───────────────────────── UC-6 Process Booking Change or Cancellation ───────────────────────── */

function applyChange(db: DB, t: number, l: Lesson, input: BookingInput): Result {
  // E2: lesson already started or completed → record only.
  if (t >= l.start) {
    log(
      l,
      t,
      'FareHarbor',
      'Change after start (not applied)',
      '',
      JSON.stringify({ date: input.date, start: input.startTime, groupSize: input.groupSize }),
    )
    sendEmail(
      db,
      owner(db),
      `Booking changed after lesson started: #${l.bookingNumber}`,
      `FareHarbor sent a change for a lesson that has already started or finished. The change was recorded but not applied.\n\n${lessonBlock(l)}`,
      t,
      { lessonId: l.id },
    )
    return ok(undefined, 'Lesson already started – change recorded only.')
  }
  const before = {
    start: l.start,
    end: l.end,
    groupSize: l.groupSize,
    type: l.type,
    location: l.location,
    clients: clientStr(l.clients),
    notes: l.customerNotes,
  }
  const held = instructorIds(l)
  const start = combine(input.date, input.startTime)
  const end = start + input.durationMin * MIN
  const diffs: string[] = []
  const track = (field: string, a: string, b: string) => {
    if (a !== b) {
      diffs.push(`${field}: ${a || '—'} → ${b || '—'}`)
      log(l, t, 'FareHarbor', field, a, b)
    }
  }
  track('Date', fmtDate(before.start), fmtDate(start))
  track('Time', fmtRange(before.start, before.end), fmtRange(start, end))
  track('Group size', String(before.groupSize), String(input.groupSize))
  track('Lesson type', before.type, input.type)
  track('Meeting location', before.location, input.location)
  track('Clients', before.clients, clientStr(input.clients))
  track('Customer notes', before.notes, input.customerNotes)
  if (!diffs.length) return ok(undefined, 'Booking already up to date – nothing changed.')

  l.start = start
  l.end = end
  l.groupSize = input.groupSize
  l.type = (input.type || l.type) as LessonType
  l.location = input.location
  l.clients = input.clients
  l.contact = input.contact
  l.customerNotes = input.customerNotes
  l.missingFields = missingFieldsOf(input)
  l.version++

  // A2: new time conflicts with an assigned instructor → remove them, open the position.
  let reopened = false
  if (before.start !== start || before.end !== end) {
    for (const p of l.positions.filter(isHeld)) {
      const u = userById(db, p.instructorId)!
      if (!checkFree(db, u, start, end, l.id).ok) {
        l.releases.push({
          instructorId: u.id,
          at: t,
          reason: 'Schedule conflict after booking change',
        })
        p.instructorId = null
        p.state = 'available'
        p.deadline = null
        reopened = true
      } else if (p.state === 'assigned') {
        p.deadline = acceptanceDeadline(start, t)
      }
    }
  }
  // A3: group size crossed a multiple of 5 → add or remove positions.
  const need = instructorsRequired(l.groupSize)
  while (l.positions.length < need) {
    l.positions.push(newPosition(db, 'available'))
    reopened = true
  }
  const releasedInstructors = new Set<string>()
  while (l.positions.length > need) {
    const rank = (p: Position) => (isOpen(p) ? 0 : p.state === 'assigned' ? 1 : 2)
    const i = l.positions
      .map((p, i) => ({ p, i }))
      .sort(
        (a, b) =>
          rank(a.p) - rank(b.p) ||
          (b.p.acceptedAt ?? b.p.assignedAt ?? 0) - (a.p.acceptedAt ?? a.p.assignedAt ?? 0),
      )[0].i
    const [p] = l.positions.splice(i, 1)
    if (p.instructorId) {
      const u = userById(db, p.instructorId)!
      releasedInstructors.add(u.id)
      l.releases.push({ instructorId: u.id, at: t, reason: 'Group size reduced' })
      sendEmail(
        db,
        u,
        `Removed from lesson (group got smaller): ${lessonLine(l)}`,
        `The group size changed, so this lesson needs fewer instructors and you are no longer on it.\n\n${lessonBlock(l)}`,
        t,
        { lessonId: l.id },
      )
    }
  }
  if (reopened) notifyFreeInstructors(db, l, t)

  const body = `The booking was changed in FareHarbor:\n\n${diffs.map((d) => `• ${d}`).join('\n')}\n\n${lessonBlock(l)}`
  for (const id of held) {
    if (releasedInstructors.has(id)) continue
    const u = userById(db, id)!
    const stillOn = holds(l, id)
    sendEmail(
      db,
      u,
      `Lesson changed: ${lessonLine(l)}`,
      stillOn
        ? body
        : `${body}\n\nThe new time conflicts with your schedule, so you have been removed from this lesson.`,
      t,
      { lessonId: l.id },
    )
  }
  sendEmail(db, owner(db), `Booking changed: #${l.bookingNumber}`, body, t, {
    lessonId: l.id,
    link: { label: 'Open lesson', path: `/lesson/${l.id}` },
  })
  return ok(undefined, `Applied ${diffs.length} change${diffs.length > 1 ? 's' : ''}.`)
}

const clientStr = (cs: Client[]) =>
  cs.map((c) => `${c.firstName} ${c.lastName} (${c.age ?? '?'}, ${c.skillLevel ?? '?'})`).join('; ')

export function changeBooking(input: BookingInput): Result {
  return commit((db, t) => {
    const l = db.lessons.find((x) => x.bookingNumber === input.bookingNumber)
    if (!l) {
      // E1: no matching lesson → import as new.
      const r = importInternal(db, t, input)
      return r.ok
        ? ok(
            undefined,
            'No lesson matched that booking number, so it was imported as a new booking.',
          )
        : r
    }
    if (l.cancelled) return fail('That booking is already cancelled.')
    return applyChange(db, t, l, input)
  })
}

export function cancelBookingFromFareHarbor(bookingNumber: string): Result {
  return commit((db, t) => {
    const l = db.lessons.find((x) => x.bookingNumber === bookingNumber)
    if (!l) return fail('No lesson matches that booking number. The cancellation was recorded.')
    if (l.cancelled) return fail('Already cancelled.')
    if (t >= l.start)
      return fail(
        'The lesson has already started; the cancellation was recorded without changing it.',
      )
    cancelInternal(db, l, t, 'Cancelled by client in FareHarbor', 'FareHarbor')
    return ok(undefined, 'Lesson cancelled and instructors notified.')
  })
}

function cancelInternal(db: DB, l: Lesson, t: number, reason: string, by: string) {
  const held = instructorIds(l)
  l.cancelled = { at: t, reason, by }
  l.version++
  log(l, t, by, 'Status', 'Active', `Cancelled – ${reason}`)
  for (const p of l.positions) {
    p.state = 'unassigned'
    p.instructorId = null
    p.deadline = null
  }
  for (const id of held) {
    const u = userById(db, id)!
    sendEmail(
      db,
      u,
      `Lesson cancelled: ${lessonLine(l)}`,
      `This lesson was cancelled (${reason}). It has been removed from your schedule.\n\n${lessonBlock(l)}`,
      t,
      { lessonId: l.id },
    )
  }
  sendEmail(
    db,
    owner(db),
    `Lesson cancelled: #${l.bookingNumber}`,
    `Reason: ${reason}\nCancelled by: ${by}\n\n${lessonBlock(l)}`,
    t,
    { lessonId: l.id },
  )
}

/* ───────────────────────── UC-1 Assign Lesson ───────────────────────── */

/** picks: positionId → instructorId */
export function assignLesson(
  lessonId: string,
  picks: Record<string, string>,
  expectedVersion: number,
): Result {
  return commit((db, t) => {
    const l = findLesson(db, lessonId)
    if (!l || l.cancelled)
      return fail(
        'This lesson was cancelled in FareHarbor while you were assigning it. The assignment was discarded.',
        { code: 'cancelled' },
      )
    if (l.version !== expectedVersion)
      return fail(
        'This lesson was changed in FareHarbor while you were assigning it. The assignment was discarded – review the updated details.',
        { code: 'changed' },
      )
    const entries = Object.entries(picks).filter(([, uid]) => uid)
    if (!entries.length) return fail('Select an instructor for at least one position.')
    const ids = entries.map(([, uid]) => uid)
    if (new Set(ids).size !== ids.length)
      return fail('The same instructor cannot fill two positions on one lesson.')
    for (const [pid, uid] of entries) {
      const p = l.positions.find((x) => x.id === pid)
      if (!p || !isOpen(p)) return fail('That position is no longer open.', { code: 'changed' })
      const u = userById(db, uid)!
      const free = checkFree(db, u, l.start, l.end, l.id)
      if (!free.ok) {
        const extra = free.conflict
          ? ` Overlapping lesson: ${fmtDate(free.conflict.start)}, ${fmtRange(free.conflict.start, free.conflict.end)} (#${free.conflict.bookingNumber}).`
          : ''
        return fail(`${u.name} cannot be assigned. ${free.reason}${extra}`, {
          conflict: free.conflict,
        })
      }
    }
    const deadline = acceptanceDeadline(l.start, t)
    const failedNames: string[] = []
    const steps: UndoStep[] = []
    for (const [pid, uid] of entries) {
      const p = l.positions.find((x) => x.id === pid)!
      const u = userById(db, uid)!
      steps.push({
        lessonId: l.id,
        positionId: p.id,
        before: { ...p },
        after: { instructorId: uid, state: 'assigned' },
      })
      p.instructorId = uid
      p.state = 'assigned'
      p.deadline = deadline
      p.assignedAt = t
      p.acceptedAt = null
      log(l, t, owner(db).name, 'Instructor', 'None', `${u.name} (assigned)`)
      const others = l.positions
        .filter((x) => x.instructorId && x.instructorId !== uid)
        .map((x) => userById(db, x.instructorId)!.name)
      const delivered = sendEmail(
        db,
        u,
        `New lesson assigned: ${lessonLine(l)}`,
        `You have been assigned a lesson. ${deadlineLine(deadline)} If it is not accepted by then it will be offered to other instructors.\n\n${lessonBlock(l)}${others.length ? `\nOther instructor${others.length > 1 ? 's' : ''}: ${others.join(', ')}` : ''}`,
        t,
        { lessonId: l.id, link: { label: 'Review and accept', path: '/awaiting' } },
      )
      p.notificationFailed = !delivered
      if (!delivered) failedNames.push(u.name)
    }
    l.noFreeInstructors = false
    l.version++
    return withUndo(
      ok(
        undefined,
        failedNames.length
          ? `Assigned, but the email to ${failedNames.join(', ')} could not be delivered (Notification failed).`
          : `Assigned. Acceptance deadline ${fmtDateTime(deadline)}.`,
      ),
      { kind: 'assign', by: owner(db).id, steps },
    )
  })
}

/** UC-1 E2 / UC-4 A1: open every unfilled position for any free instructor to claim. */
export function openToAvailable(lessonId: string): Result<number> {
  return commit((db, t) => {
    const l = findLesson(db, lessonId)
    if (!l || l.cancelled) return fail('Lesson not found or cancelled.')
    l.positions.forEach((p) => p.state === 'unassigned' && (p.state = 'available'))
    l.version++
    log(l, t, owner(db).name, 'Status', 'Unassigned', 'Available')
    const n = notifyFreeInstructors(db, l, t)
    return ok(
      n,
      n
        ? `Opened to Available. ${n} free instructor${n > 1 ? 's' : ''} emailed.`
        : 'Opened to Available, but no instructor is free at that time.',
    )
  })
}

/* ───────────────────────── UC-2 Claim Available Lesson ───────────────────────── */

export function claimLesson(
  lessonId: string,
  uid: string,
  seen: { start: number; end: number },
): Result {
  return commit((db, t) => {
    const l = findLesson(db, lessonId)
    if (!l || l.cancelled || l.start !== seen.start || l.end !== seen.end)
      return fail(
        'This lesson was changed or cancelled in FareHarbor and is no longer available as listed.',
        { code: 'changed' },
      )
    const p = l.positions.find((x) => x.state === 'available')
    if (!p) return fail('Another instructor already claimed this lesson.', { code: 'claimed' })
    if (holds(l, uid)) return fail('You are already on this lesson.')
    const u = userById(db, uid)!
    const free = checkFree(db, u, l.start, l.end, l.id)
    if (!free.ok)
      return fail(
        `You cannot claim this lesson. ${free.reason.replace(u.name + "'s", 'your').replace(u.name, 'You')}`,
        { code: 'notfree' },
      )
    const step: UndoStep = {
      lessonId: l.id,
      positionId: p.id,
      before: { ...p },
      after: { instructorId: uid, state: 'accepted' },
    }
    p.instructorId = uid
    p.state = 'accepted'
    p.assignedAt = t
    p.acceptedAt = t
    p.deadline = null
    l.version++
    log(l, t, u.name, 'Instructor', 'Open', `${u.name} (claimed)`)
    if (!l.positions.some((x) => x.state === 'available')) l.noFreeInstructors = false
    sendEmail(
      db,
      u,
      `You claimed: ${lessonLine(l)}`,
      `This lesson is now on your schedule as Accepted.\n\n${lessonBlock(l)}`,
      t,
      { lessonId: l.id },
    )
    const left = l.positions.filter(isOpen).length
    return withUndo(
      ok(
        undefined,
        left
          ? `Claimed. ${left} instructor position${left > 1 ? 's' : ''} still open.`
          : 'Claimed – the lesson is on your schedule.',
      ),
      { kind: 'claim', by: uid, steps: [step] },
    )
  })
}

/* ───────────────────────── UC-7 Accept Assigned Lesson ───────────────────────── */

function acceptOne(
  db: DB,
  l: Lesson | undefined,
  uid: string,
  t: number,
  steps: UndoStep[],
): Result {
  if (!l) return fail('Lesson not found.')
  const p = l.positions.find((x) => x.instructorId === uid && x.state === 'assigned')
  if (!p) {
    if (l.releases.some((r) => r.instructorId === uid && r.reason === 'Not accepted in time'))
      return fail(
        'The acceptance deadline passed and this lesson was released. It is no longer assigned to you.',
        { code: 'released' },
      )
    return fail('The owner cancelled or reassigned this lesson. It is no longer assigned to you.', {
      code: 'removed',
    })
  }
  if (p.deadline != null && p.deadline <= t)
    return fail('The acceptance deadline has passed.', { code: 'released' })
  steps.push({
    lessonId: l.id,
    positionId: p.id,
    before: { ...p },
    after: { instructorId: uid, state: 'accepted' },
  })
  p.state = 'accepted'
  p.acceptedAt = t
  p.deadline = null
  l.version++
  log(l, t, userById(db, uid)!.name, 'Acceptance', 'Assigned', 'Accepted')
  return ok()
}

export function acceptLesson(lessonId: string, uid: string): Result {
  return commit((db, t) => {
    const steps: UndoStep[] = []
    const r = acceptOne(db, findLesson(db, lessonId), uid, t, steps)
    return r.ok
      ? withUndo(ok(undefined, 'Accepted – the lesson is on your schedule.'), {
          kind: 'accept',
          by: uid,
          steps,
        })
      : r
  })
}

export function acceptAll(uid: string): Result<number> {
  return commit((db, t) => {
    const mine = db.lessons.filter(
      (l) =>
        !l.cancelled && l.positions.some((p) => p.instructorId === uid && p.state === 'assigned'),
    )
    let n = 0
    const steps: UndoStep[] = []
    for (const l of mine) if (acceptOne(db, l, uid, t, steps).ok) n++
    return withUndo(ok(n, `Accepted ${n} lesson${n === 1 ? '' : 's'}.`), {
      kind: 'accept',
      by: uid,
      steps,
    })
  })
}

/* ───────────────────────── UC-4 Address Instructor Call-Out ───────────────────────── */

export function recordCallOut(instructorId: string, dates: string[]): Result<string> {
  return commit((db, t) => {
    const u = userById(db, instructorId)
    if (!u) return fail('Select an instructor.')
    if (!dates.length) return fail('Enter at least one date.')
    const today = dayKey(t)
    if (dates.some((d) => d < today)) return fail('Call-out dates cannot be in the past.')
    const affected = db.lessons
      .filter(
        (l) =>
          !l.cancelled && l.start > t && holds(l, instructorId) && dates.includes(dayKey(l.start)),
      )
      .sort((a, b) => a.start - b.start)
    if (!affected.length)
      return fail(
        `${u.name} has no upcoming lessons to cover on ${dates.length > 1 ? 'those dates' : 'that date'}.`,
        { code: 'none' },
      )
    const co = {
      id: nextId(db, 'c'),
      instructorId,
      dates: [...dates].sort(),
      recordedAt: t,
      recordedBy: owner(db).name,
      lessonIds: affected.map((l) => l.id),
      resolvedAt: null,
    }
    db.callOuts.push(co)
    return ok(
      co.id,
      `Call-out recorded. ${affected.length} lesson${affected.length > 1 ? 's' : ''} need coverage.`,
    )
  })
}

/** Move a position held by `fromUid` to `toUid` (Assigned) or to the Available list when toUid is null. */
function replaceInstructor(
  db: DB,
  l: Lesson,
  fromUid: string,
  toUid: string | null,
  reason: 'Call-out' | 'Removed by owner',
  t: number,
): Result {
  const p = l.positions.find((x) => x.instructorId === fromUid && isHeld(x))
  if (!p) return fail('That instructor is no longer on this lesson.')
  const from = userById(db, fromUid)!
  if (toUid) {
    const to = userById(db, toUid)!
    const free = checkFree(db, to, l.start, l.end, l.id)
    if (!free.ok) {
      const extra = free.conflict
        ? ` Overlapping lesson: ${fmtDate(free.conflict.start)}, ${fmtRange(free.conflict.start, free.conflict.end)}.`
        : ''
      return fail(`${to.name} cannot be assigned. ${free.reason}${extra}`, {
        conflict: free.conflict,
      })
    }
  }
  l.releases.push({ instructorId: fromUid, at: t, reason })
  l.version++
  if (toUid) {
    const to = userById(db, toUid)!
    p.instructorId = toUid
    p.state = 'assigned'
    p.deadline = acceptanceDeadline(l.start, t)
    p.assignedAt = t
    p.acceptedAt = null
    log(
      l,
      t,
      owner(db).name,
      'Instructor',
      from.name,
      `${to.name} (assigned – ${reason.toLowerCase()})`,
    )
    p.notificationFailed = !sendEmail(
      db,
      to,
      `New lesson assigned (covering ${from.name}): ${lessonLine(l)}`,
      `You have been assigned this lesson to cover for ${from.name}. ${deadlineLine(p.deadline)}\n\n${lessonBlock(l)}`,
      t,
      { lessonId: l.id, link: { label: 'Review and accept', path: '/awaiting' } },
    )
  } else {
    p.instructorId = null
    p.state = 'available'
    p.deadline = null
    p.acceptedAt = null
    log(l, t, owner(db).name, 'Instructor', from.name, 'Open to Available')
    notifyFreeInstructors(db, l, t)
  }
  sendEmail(
    db,
    from,
    `Removed from lesson: ${lessonLine(l)}`,
    `${reason === 'Call-out' ? 'Because you called out, this' : 'This'} lesson has been removed from your schedule.\n\n${lessonBlock(l)}`,
    t,
    { lessonId: l.id },
  )
  return ok()
}

export function coverCallOutLesson(
  callOutId: string,
  lessonId: string,
  toUid: string | null,
): Result {
  return commit((db, t) => {
    const co = db.callOuts.find((c) => c.id === callOutId)
    const l = findLesson(db, lessonId)
    if (!co || !l) return fail('Not found.')
    const r = replaceInstructor(db, l, co.instructorId, toUid, 'Call-out', t)
    if (!r.ok) return r
    const remaining = co.lessonIds.filter((id) =>
      holds(findLesson(db, id)!, co.instructorId),
    ).length
    if (remaining === 0) co.resolvedAt = t
    return ok(
      undefined,
      toUid ? `Assigned to ${userById(db, toUid)!.name}.` : 'Opened to Available.',
    )
  })
}

export function removeFromLesson(lessonId: string, fromUid: string, toUid: string | null): Result {
  return commit((db, t) => {
    const l = findLesson(db, lessonId)
    if (!l) return fail('Not found.')
    return replaceInstructor(db, l, fromUid, toUid, 'Removed by owner', t)
  })
}

/* ───────────────────────── UC-11 Edit Availability and Preferences ───────────────────────── */

export function validateAvailability(av: WeeklyAvailability, prefs: Preferences): string[] {
  const errs: string[] = []
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  av.forEach((ranges, d) => {
    ranges.forEach((r, i) => {
      if (!r.start || !r.end)
        errs.push(`${days[d]} row ${i + 1}: enter both a start and an end time.`)
      else if (hmToMin(r.end) <= hmToMin(r.start))
        errs.push(`${days[d]} ${r.start}–${r.end}: the end time must be after the start time.`)
    })
    const sorted = ranges
      .filter((r) => r.start && r.end)
      .sort((a, b) => hmToMin(a.start) - hmToMin(b.start))
    for (let i = 1; i < sorted.length; i++)
      if (hmToMin(sorted[i].start) < hmToMin(sorted[i - 1].end))
        errs.push(
          `${days[d]}: ${sorted[i - 1].start}–${sorted[i - 1].end} and ${sorted[i].start}–${sorted[i].end} overlap.`,
        )
  })
  if (!Number.isInteger(prefs.maxLessonsPerDay) || prefs.maxLessonsPerDay < 1)
    errs.push('Most lessons per day must be a whole number of at least 1.')
  return errs
}

export function saveAvailability(
  uid: string,
  av: WeeklyAvailability,
  prefs: Preferences,
): Result<string[]> {
  const errs = validateAvailability(av, prefs)
  if (errs.length) return fail('Some entries are invalid.', { details: errs })
  return commit((db, t) => {
    const u = userById(db, uid)!
    u.availability = av.map((rs) => [...rs].sort((a, b) => hmToMin(a.start) - hmToMin(b.start)))
    u.preferences = prefs
    u.hasSetAvailability = true
    // A3: lessons now outside availability stay assigned until the owner changes them.
    const outside = db.lessons
      .filter((l) => !l.cancelled && l.start > t && holds(l, uid))
      .filter((l) => !checkFree(db, u, l.start, l.end, l.id).ok)
      .map((l) => l.id)
    return ok(outside, 'Availability and preferences saved.')
  })
}

/* ───────────────────────── UC-12 Log Lesson Notes ───────────────────────── */

export function saveNote(
  lessonId: string,
  uid: string,
  text: string,
  actual: string,
  noteId?: string,
): Result {
  const trimmed = text.trim()
  const hasNum = actual.trim() !== ''
  if (!trimmed && !hasNum) return fail('Enter notes or a number of students.')
  const n = hasNum ? Number(actual) : null
  if (hasNum && (!Number.isInteger(n) || n! < 0))
    return fail('The number of students must be a whole number of 0 or more.')
  return commit((db, t) => {
    const l = findLesson(db, lessonId)!
    const existing = noteId ? l.notes.find((x) => x.id === noteId && x.authorId === uid) : undefined
    if (existing) {
      existing.text = trimmed
      existing.actualStudents = n
      existing.editedAt = t
    } else {
      l.notes.push({
        id: nextId(db, 'n'),
        authorId: uid,
        text: trimmed,
        actualStudents: n,
        at: t,
        editedAt: null,
      })
    }
    if (n != null) l.actualStudents = n
    l.version++
    return ok(undefined, 'Notes saved to the lesson history.')
  })
}

/* ───────────────────────── UC-14 Edit Lesson History ───────────────────────── */

export function editLessonRecord(
  lessonId: string,
  changes: {
    instructorIds: string[]
    actualStudents: string
    status: 'Completed' | 'Cancelled'
    ownerNote: string
  },
): Result {
  const errs: string[] = []
  const n = changes.actualStudents.trim() === '' ? null : Number(changes.actualStudents)
  if (n != null && (!Number.isInteger(n) || n < 0))
    errs.push('Actual number of students must be a whole number of 0 or more.')
  return commit((db, t) => {
    const l = findLesson(db, lessonId)
    if (!l) return fail('Lesson not found.')
    if (l.start > t) return fail('Only lessons that have already taken place can be edited here.')
    for (const id of changes.instructorIds) {
      const u = userById(db, id)
      if (!u || u.role !== 'instructor') errs.push('Each instructor must be an instructor account.')
    }
    if (errs.length) return fail(errs[0], { details: errs })
    const by = owner(db).name
    const oldIds = instructorIds(l)
    if (oldIds.join() !== changes.instructorIds.join()) {
      log(l, t, by, 'Instructor of record', names(db, oldIds), names(db, changes.instructorIds))
      l.positions = changes.instructorIds.map((id) => ({
        ...newPosition(db, 'accepted'),
        instructorId: id,
        acceptedAt: t,
      }))
      if (!l.positions.length) l.positions = [newPosition(db, 'unassigned')]
    }
    if (n !== l.actualStudents) {
      log(l, t, by, 'Actual students', String(l.actualStudents ?? '—'), String(n ?? '—'))
      l.actualStudents = n
    }
    const wasCancelled = !!l.cancelled
    if (changes.status === 'Cancelled' && !wasCancelled) {
      l.cancelled = { at: t, reason: 'Marked as not run (history correction)', by }
      log(l, t, by, 'Status', 'Completed', 'Cancelled')
    } else if (changes.status === 'Completed' && wasCancelled) {
      log(l, t, by, 'Status', 'Cancelled', 'Completed')
      l.cancelled = null
    }
    if (changes.ownerNote.trim()) {
      l.notes.push({
        id: nextId(db, 'n'),
        authorId: owner(db).id,
        text: changes.ownerNote.trim(),
        actualStudents: null,
        at: t,
        editedAt: null,
      })
      log(l, t, by, 'Note added', '', changes.ownerNote.trim())
    }
    l.version++
    return ok(undefined, 'Lesson record corrected.')
  })
}

/* ───────────────────────── UC-16 Cancel or Reschedule Lesson ───────────────────────── */

export function rescheduleLesson(
  lessonId: string,
  date: string,
  time: string,
  keepInstructors: boolean,
): Result {
  return commit((db, t) => {
    const l = findLesson(db, lessonId)
    if (!l || l.cancelled) return fail('Lesson not found or cancelled.')
    if (t >= l.start) return fail('This lesson has already started.')
    if (!date || !time) return fail('Enter a new date and start time.')
    const start = combine(date, time)
    if (start <= t) return fail('The new date and start time must be in the future.')
    const end = start + (l.end - l.start)
    const held = instructorIds(l)
    if (keepInstructors) {
      for (const id of held) {
        const u = userById(db, id)!
        const free = checkFree(db, u, start, end, l.id)
        if (!free.ok)
          return fail(`${u.name} cannot keep this lesson at the new time. ${free.reason}`, {
            conflict: free.conflict,
          })
      }
    }
    log(
      l,
      t,
      owner(db).name,
      'Date and time',
      `${fmtDate(l.start)} ${fmtRange(l.start, l.end)}`,
      `${fmtDate(start)} ${fmtRange(start, end)}`,
    )
    l.start = start
    l.end = end
    l.version++
    l.ownerAlertedAt = null
    const late = start - t < ACCEPT_WINDOW
    if (keepInstructors && held.length) {
      const deadline = acceptanceDeadline(start, t)
      for (const p of l.positions) {
        if (p.instructorId) {
          p.state = 'assigned'
          p.deadline = deadline
          p.acceptedAt = null
          sendEmail(
            db,
            userById(db, p.instructorId)!,
            `Lesson rescheduled: ${lessonLine(l)}`,
            `This lesson moved to a new date and time. You are still assigned. ${deadlineLine(deadline)}\n\n${lessonBlock(l)}`,
            t,
            { lessonId: l.id, link: { label: 'Review and accept', path: '/awaiting' } },
          )
        } else p.state = late ? 'available' : 'unassigned'
      }
    } else {
      for (const p of l.positions) {
        p.instructorId = null
        p.state = late ? 'available' : 'unassigned'
        p.deadline = null
        p.acceptedAt = null
      }
      for (const id of held)
        sendEmail(
          db,
          userById(db, id)!,
          `Lesson rescheduled – removed from your schedule: ${lessonLine(l)}`,
          `This lesson moved to ${fmtDateTime(start)}. You have been removed from it; the owner will reassign it.\n\n${lessonBlock(l)}`,
          t,
          { lessonId: l.id },
        )
      if (late) notifyFreeInstructors(db, l, t)
    }
    l.fareHarborNotUpdated = db.demo.fareHarborApiDown
    return ok(
      undefined,
      db.demo.fareHarborApiDown
        ? 'Rescheduled, but FareHarbor could not be updated. Make the change in FareHarbor yourself.'
        : `Rescheduled to ${fmtDateTime(start)}${late && !keepInstructors ? ' and opened to Available (under 24 hours away)' : ''}. FareHarbor updated.`,
    )
  })
}

export function cancelLesson(lessonId: string, reason: string): Result {
  return commit((db, t) => {
    const l = findLesson(db, lessonId)
    if (!l || l.cancelled) return fail('Lesson not found or already cancelled.')
    if (t >= l.start) return fail('This lesson has already started.')
    if (!reason.trim()) return fail('Enter a reason.')
    cancelInternal(db, l, t, reason.trim(), owner(db).name)
    l.fareHarborNotUpdated = db.demo.fareHarborApiDown
    return ok(
      undefined,
      db.demo.fareHarborApiDown
        ? 'Cancelled, but FareHarbor could not be updated. Cancel the booking in FareHarbor yourself.'
        : 'Cancelled. Instructors notified and FareHarbor updated.',
    )
  })
}

export function markReviewed(lessonId: string): Result {
  return commit((db, t) => {
    const l = findLesson(db, lessonId)!
    if (
      !l.location ||
      !l.clients.length ||
      l.clients.some((c) => !c.firstName || !c.lastName) ||
      l.groupSize < 1
    )
      return fail(
        'Correct the missing booking details in Demo → FareHarbor → Change booking before reviewing.',
      )
    log(
      l,
      t,
      owner(db).name,
      'Review',
      `Missing: ${l.missingFields.join(', ')}`,
      'Reviewed by owner',
    )
    l.missingFields = []
    l.version++
    return ok(undefined, 'Marked as reviewed. The lesson can now be staffed.')
  })
}

/* ───────────────────────── UC-17 / UC-20 Instructor accounts ───────────────────────── */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const phoneOk = (p: string) => p.replace(/\D/g, '').length === 10

function validateAccount(
  db: DB,
  name: string,
  email: string,
  phone: string,
  selfId?: string,
): string[] {
  const e: string[] = []
  if (!name.trim()) e.push('Name cannot be blank.')
  if (!EMAIL_RE.test(email.trim())) e.push('Email is not correctly formatted.')
  else if (
    db.users.some(
      (u) =>
        u.id !== selfId &&
        u.email.toLowerCase() === email.trim().toLowerCase() &&
        (selfId || u.active),
    )
  )
    e.push('That email is already in use by another account.')
  if (!phoneOk(phone)) e.push('Phone number must have 10 digits.')
  return e
}

function issueToken(db: DB, userId: string, kind: 'invite' | 'reset', t: number) {
  const token = `${kind}-${crypto.randomUUID()}-${crypto.randomUUID()}`
  db.tokens.push({
    token,
    userId,
    kind,
    expiresAt: t + (kind === 'invite' ? 3 * DAY : 2 * HOUR),
    used: false,
  })
  return token
}

function sendInvite(db: DB, u: User, t: number): boolean {
  const token = issueToken(db, u.id, 'invite', t)
  return sendEmail(
    db,
    u,
    'You are invited to the Central Coast Surf School schedule',
    `Hi ${u.name.split(' ')[0]},\n\nJustin added you as an instructor. Set your password with the link below (valid 3 days), then enter your weekly availability.`,
    t,
    { link: { label: 'Set your password', path: `/set-password/${token}` } },
  )
}

export function createInstructor(name: string, email: string, phone: string): Result<string> {
  return commit((db, t) => {
    const inactive = db.users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase() && !u.active,
    )
    if (inactive)
      return fail(`${email} belongs to an inactive instructor account (${inactive.name}).`, {
        code: 'inactive',
        userId: inactive.id,
      })
    const errs = validateAccount(db, name, email, phone)
    if (errs.length) return fail(errs[0], { details: errs })
    const u: User = {
      id: nextId(db, 'u'),
      role: 'instructor',
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password: null,
      active: true,
      availability: [[], [], [], [], [], [], []],
      preferences: {
        ageGroups: ['Kids (6-12)', 'Teens (13-17)', 'Adults (18+)'],
        skillLevels: ['Beginner', 'Intermediate', 'Advanced'],
        maxLessonsPerDay: 3,
      },
      hasSetAvailability: false,
      failedLogins: 0,
      lockedUntil: null,
      emailBounces: false,
      createdAt: t,
    }
    db.users.push(u)
    const sent = sendInvite(db, u, t)
    return sent
      ? ok(u.id, `Account created and invitation emailed to ${u.email}.`)
      : ok(
          u.id,
          'Account created, but the invitation email could not be delivered. Use Resend invitation.',
        )
  })
}

export function reactivateInstructor(uid: string): Result {
  return commit((db, t) => {
    const u = userById(db, uid)!
    u.active = true
    sendInvite(db, u, t)
    return ok(undefined, `${u.name} reactivated and a new invitation was sent.`)
  })
}

export function resendInvite(uid: string): Result {
  return commit((db, t) => {
    const u = userById(db, uid)!
    db.tokens.forEach((k) => k.userId === uid && k.kind === 'invite' && (k.used = true))
    return sendInvite(db, u, t)
      ? ok(undefined, 'Invitation resent.')
      : fail('The invitation email could not be delivered.')
  })
}

export function updateInstructor(
  uid: string,
  f: { name: string; email: string; phone: string; active: boolean },
): Result {
  return commit((db, t) => {
    const errs = validateAccount(db, f.name, f.email, f.phone, uid)
    if (errs.length) return fail(errs[0], { details: errs })
    const u = userById(db, uid)!
    if (!f.active && u.active) {
      const stillHeld = db.lessons.filter((l) => !l.cancelled && l.start > t && holds(l, uid))
      if (stillHeld.length)
        return fail(
          `Reassign or open ${stillHeld.length} upcoming lesson${stillHeld.length > 1 ? 's' : ''} before making ${u.name} inactive.`,
        )
    }
    u.name = f.name.trim()
    u.email = f.email.trim()
    u.phone = f.phone.trim()
    u.active = f.active
    return ok(undefined, 'Account saved.')
  })
}

export function sendPasswordReset(email: string): Result {
  return commit((db, t) => {
    const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
    // Same message either way so the form does not reveal which emails have accounts.
    if (u && u.active) {
      const token = issueToken(db, u.id, 'reset', t)
      sendEmail(
        db,
        u,
        'Reset your password',
        'Use the link below to set a new password. It expires in 2 hours.',
        t,
        { link: { label: 'Set a new password', path: `/set-password/${token}` } },
      )
    }
    return ok(undefined, 'If that email has an active account, a reset link is on its way.')
  })
}

/* ───────────────────────── UC-18 Log In ───────────────────────── */

export const PASSWORD_RULES = [
  'At least 8 characters',
  'At least one letter',
  'At least one number',
]
export function passwordProblems(pw: string): string[] {
  const p: string[] = []
  if (pw.length < 8) p.push(PASSWORD_RULES[0])
  if (!/[a-z]/i.test(pw)) p.push(PASSWORD_RULES[1])
  if (!/\d/.test(pw)) p.push(PASSWORD_RULES[2])
  return p
}

const MAX_ATTEMPTS = 5
const LOCK_MS = 15 * MIN

export function login(email: string, password: string): Result<string> {
  return commit((db, t) => {
    const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
    if (!u) return fail('The email or password is incorrect.')
    if (u.lockedUntil && u.lockedUntil > t)
      return fail(
        `Sign-in is temporarily locked after repeated failed attempts. Try again at ${fmtDateTime(u.lockedUntil)}.`,
        { code: 'locked' },
      )
    if (!u.active) return fail('This account is inactive. Contact the owner.', { code: 'inactive' })
    if (u.password == null)
      return fail('This account has not been set up yet. Use the link in your invitation email.')
    if (u.password !== password) {
      u.failedLogins += 1
      if (u.failedLogins >= MAX_ATTEMPTS) {
        u.lockedUntil = t + LOCK_MS
        u.failedLogins = 0
        return fail('Too many failed attempts. Sign-in is locked for 15 minutes.', {
          code: 'locked',
        })
      }
      return fail('The email or password is incorrect.')
    }
    u.failedLogins = 0
    u.lockedUntil = null
    return ok(u.id)
  })
}

export function setPasswordWithToken(
  token: string,
  pw: string,
): Result<{ userId: string; kind: 'invite' | 'reset' }> {
  return commit((db, t) => {
    const k = db.tokens.find((x) => x.token === token)
    if (!k || k.used)
      return fail('This link has already been used or is not valid.', { code: 'expired' })
    if (k.expiresAt < t)
      return fail('This link has expired. Ask the owner to send a new invitation.', {
        code: 'expired',
      })
    const probs = passwordProblems(pw)
    if (probs.length) return fail('The password does not meet the rules.', { details: probs })
    const u = userById(db, k.userId)!
    u.password = pw
    u.failedLogins = 0
    u.lockedUntil = null
    k.used = true
    return ok({ userId: u.id, kind: k.kind })
  })
}

/* ───────────────────────── Demo controls ───────────────────────── */

export function advanceClock(ms: number) {
  commit((db) => {
    db.demo.clockOffset += ms
  })
}
export function resetClock() {
  commit((db) => {
    db.demo.clockOffset = 0
  })
}
export function setDemoFlag(key: 'schedulerPaused' | 'fareHarborApiDown', value: boolean) {
  commit((db) => {
    db.demo[key] = value
  })
}
export function setBounce(uid: string, value: boolean) {
  commit((db) => {
    userById(db, uid)!.emailBounces = value
  })
}
export function setAlertWindow(hours: number) {
  commit((db) => {
    db.settings.alertWindowHours = hours
    db.lessons.forEach((l) => (l.ownerAlertedAt = null))
  })
}
export function clearOutbox() {
  commit((db) => {
    db.emails = []
  })
}

export const hhmm = toHM

/* ───────────────────────── Undo (assign, accept, claim) ───────────────────────── */

const withUndo = <T>(r: Result<T>, undo: Undo): Result<T> =>
  r.ok && undo.steps.length ? { ...r, undo } : r

/**
 * Reverse a just-made assignment, acceptance or claim. Every position must still be exactly as the
 * action left it; if anything has changed since (accepted, released, reassigned, cancelled), nothing is undone.
 */
export function undoAction(undo: Undo): Result {
  return commit((db, t) => {
    const by = userById(db, undo.by)?.name ?? 'Unknown'
    for (const s of undo.steps) {
      const l = findLesson(db, s.lessonId)
      const p = l?.positions.find((x) => x.id === s.positionId)
      if (
        !l ||
        l.cancelled ||
        !p ||
        p.instructorId !== s.after.instructorId ||
        p.state !== s.after.state
      )
        return fail('This can no longer be undone – the lesson has changed since.')
      if (undo.kind === 'accept' && s.before.deadline != null && s.before.deadline <= t)
        return fail('This can no longer be undone – the acceptance deadline has passed.')
      if (l.start <= t) return fail('This can no longer be undone – the lesson has started.')
    }
    for (const s of undo.steps) {
      const l = findLesson(db, s.lessonId)!
      const p = l.positions.find((x) => x.id === s.positionId)!
      const u = userById(db, s.after.instructorId)
      Object.assign(p, s.before)
      l.version++
      const label = { assign: 'Assignment', accept: 'Acceptance', claim: 'Claim' }[undo.kind]
      log(
        l,
        t,
        by,
        label,
        `${u?.name ?? ''} (${s.after.state})`,
        `Undone – back to ${s.before.state === 'unassigned' ? 'Unassigned' : s.before.state[0].toUpperCase() + s.before.state.slice(1)}`,
      )
      if (undo.kind === 'assign' && u)
        sendEmail(
          db,
          u,
          `Assignment withdrawn: ${lessonLine(l)}`,
          `Please ignore the earlier assignment email – this lesson is no longer assigned to you.\n\n${lessonBlock(l)}`,
          t,
          { lessonId: l.id },
        )
    }
    const n = undo.steps.length
    const what = {
      assign: 'Assignment',
      accept: n > 1 ? `${n} acceptances` : 'Acceptance',
      claim: 'Claim',
    }[undo.kind]
    return ok(undefined, `${what} undone.`)
  })
}
