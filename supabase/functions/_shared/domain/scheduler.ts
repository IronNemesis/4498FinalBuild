// The "System" actor: scheduled checks that run on every change and on a timer.
// UC-3 Release Unaccepted Lesson, late-lesson opening, and the owner's alert window.
import type { DB, Lesson, User } from './types.ts'
import { ACCEPT_WINDOW, freeInstructorsFor, openCount, owner, userById } from './rules.ts'
import { lessonBlock, lessonLine, sendEmail } from './mail.ts'
import { HOUR, fmtDateTime, fmtDuration } from './time.ts'

/** Email every free instructor (except `skip`) that a lesson is open to claim. Returns how many were free. */
export function notifyFreeInstructors(db: DB, l: Lesson, t: number, skip: string[] = []): number {
  const free = freeInstructorsFor(db, l)
  for (const u of free) {
    if (skip.includes(u.id)) continue
    const ok = sendEmail(
      db,
      u,
      `Lesson available to claim: ${lessonLine(l)}`,
      `A lesson needs an instructor and you are free at that time. The first instructor to claim it will teach it.\n\n${lessonBlock(l)}`,
      t,
      { lessonId: l.id, link: { label: 'Open Available lessons', path: '/available' } },
    )
    if (!ok) l.positions.forEach((p) => p.state === 'available' && (p.notificationFailed = true))
  }
  l.noFreeInstructors = free.length === 0 && openCount(l) > 0
  return free.length
}

function releaseUnaccepted(db: DB, l: Lesson, t: number) {
  const released: User[] = []
  for (const p of l.positions) {
    // A1: already accepted positions are left alone. A2: only the unaccepted instructor is removed.
    if (p.state !== 'assigned' || p.deadline == null || p.deadline > t) continue
    const u = userById(db, p.instructorId)!
    l.releases.push({ instructorId: u.id, at: t, reason: 'Not accepted in time' })
    p.state = 'available'
    p.instructorId = null
    p.deadline = null
    p.assignedAt = null
    released.push(u)
  }
  if (!released.length) return
  l.version++
  l.changes.push({
    at: t,
    by: 'System',
    field: 'Instructor',
    old: released.map((u) => u.name).join(', '),
    new: 'Released – not accepted in time',
  })

  let failed = false
  for (const u of released) {
    failed =
      !sendEmail(
        db,
        u,
        `Lesson released: ${lessonLine(l)}`,
        `You did not accept this lesson 24 hours before it starts, so it has been released and offered to other instructors.\n\n${lessonBlock(l)}`,
        t,
        { lessonId: l.id },
      ) || failed
  }
  const freeCount = notifyFreeInstructors(
    db,
    l,
    t,
    released.map((u) => u.id),
  )
  failed =
    !sendEmail(
      db,
      owner(db),
      `Lesson released – not accepted: ${lessonLine(l)}`,
      `${released.map((u) => u.name).join(' and ')} did not accept this lesson in time. It is now Available for any free instructor to claim.\n\n${lessonBlock(l)}\n\nInstructors free at that time: ${freeCount}${freeCount === 0 ? ' — no one is free, this lesson needs your attention.' : ''}`,
      t,
      { lessonId: l.id, link: { label: 'Open dashboard', path: '/dashboard' } },
    ) || failed
  if (failed) l.positions.forEach((p) => p.state === 'available' && (p.notificationFailed = true))
}

/** Lessons inside 24 hours that were never assigned go straight to the Available list (UC-5 A1, UC-16 A2). */
function openLateLessons(db: DB, l: Lesson, t: number): boolean {
  if (l.start - t >= ACCEPT_WINDOW) return false
  const late = l.positions.filter((p) => p.state === 'unassigned')
  if (!late.length) return false
  late.forEach((p) => (p.state = 'available'))
  l.version++
  notifyFreeInstructors(db, l, t)
  return true
}

function alertOwner(db: DB, l: Lesson, t: number) {
  const open = openCount(l)
  sendEmail(
    db,
    owner(db),
    `⚠ Lesson still has no instructor: ${lessonLine(l)}`,
    `This lesson starts ${fmtDateTime(l.start)} (in ${fmtDuration(l.start - t)}) and still has ${open} open instructor position${open > 1 ? 's' : ''}.\n\n${lessonBlock(l)}\n\nIf nobody claims it, reschedule with the client using Cancel or Reschedule Lesson.`,
    t,
    { lessonId: l.id, link: { label: 'Open dashboard', path: '/dashboard' } },
  )
  l.ownerAlertedAt = t
}

/** Returns true if anything changed. */
export function runScheduler(db: DB, t: number): boolean {
  if (db.demo.schedulerPaused) return false
  let changed = false
  // E4: if a run was missed, every overdue lesson is handled in order of start time.
  const upcoming = db.lessons
    .filter((l) => !l.cancelled && l.start > t)
    .sort((a, b) => a.start - b.start)
  for (const l of upcoming) {
    if (l.missingFields.length) continue
    const v = l.version
    releaseUnaccepted(db, l, t)
    openLateLessons(db, l, t)
    if (
      openCount(l) > 0 &&
      l.start - t <= db.settings.alertWindowHours * HOUR &&
      l.ownerAlertedAt == null
    ) {
      alertOwner(db, l, t)
      changed = true
    }
    if (openCount(l) === 0 && (l.ownerAlertedAt != null || l.noFreeInstructors)) {
      l.ownerAlertedAt = null
      l.noFreeInstructors = false
      changed = true
    }
    if (l.version !== v) changed = true
  }
  db.demo.lastSchedulerRun = t
  return changed
}
