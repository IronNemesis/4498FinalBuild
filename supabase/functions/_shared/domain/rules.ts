// Pure business rules shared by every use case.
import type { AgeGroup, DB, Lesson, LessonStatus, Position, User } from './types.ts'
import { DAY, HOUR, dayOfWeek, dayKey, hmToMin, minOfDay, startOfWeek } from './time.ts'

export const STUDENTS_PER_INSTRUCTOR = 5
export const ACCEPT_WINDOW = 24 * HOUR

export const instructorsRequired = (groupSize: number) =>
  Math.max(1, Math.ceil(groupSize / STUDENTS_PER_INSTRUCTOR))

export const isOpen = (p: Position) => p.state === 'unassigned' || p.state === 'available'
export const isHeld = (p: Position) => p.state === 'assigned' || p.state === 'accepted'

export function lessonStatus(lesson: Lesson, now: number): LessonStatus {
  if (lesson.cancelled) return 'Cancelled'
  if (now >= lesson.end) return 'Completed'
  if (lesson.missingFields.length > 0) return 'Needs review'
  const states = lesson.positions.map((p) => p.state)
  if (states.includes('available')) return 'Available'
  if (states.includes('unassigned')) return 'Unassigned'
  if (states.includes('assigned')) return 'Assigned'
  return 'Accepted'
}

export const isUpcoming = (l: Lesson, now: number) => !l.cancelled && l.start > now

export function instructorIds(lesson: Lesson): string[] {
  return lesson.positions.filter(isHeld).map((p) => p.instructorId!)
}

export function holds(lesson: Lesson, userId: string): boolean {
  return lesson.positions.some((p) => isHeld(p) && p.instructorId === userId)
}

export const openCount = (l: Lesson) => l.positions.filter(isOpen).length

export const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) =>
  aStart < bEnd && bStart < aEnd

export function ageGroupOf(age: number): AgeGroup {
  if (age <= 12) return 'Kids (6-12)'
  if (age <= 17) return 'Teens (13-17)'
  return 'Adults (18+)'
}

export function withinAvailability(user: User, start: number, end: number): boolean {
  const dow = dayOfWeek(start)
  const s = minOfDay(start)
  const e = s + Math.round((end - start) / 60_000)
  return user.availability[dow].some((r) => hmToMin(r.start) <= s && e <= hmToMin(r.end))
}

export function calledOutOn(db: DB, userId: string, ts: number): boolean {
  const k = dayKey(ts)
  return db.callOuts.some((c) => c.instructorId === userId && c.dates.includes(k))
}

export function overlappingLesson(
  db: DB,
  userId: string,
  start: number,
  end: number,
  excludeId?: string,
) {
  return db.lessons.find(
    (l) =>
      l.id !== excludeId &&
      !l.cancelled &&
      holds(l, userId) &&
      overlaps(start, end, l.start, l.end),
  )
}

export type FreeCheck = { ok: true } | { ok: false; reason: string; conflict?: Lesson }

/** Is the instructor free for this time: active, inside weekly availability, not called out, no overlapping lesson. */
export function checkFree(
  db: DB,
  user: User,
  start: number,
  end: number,
  excludeId?: string,
): FreeCheck {
  if (!user.active) return { ok: false, reason: `${user.name}'s account is inactive.` }
  if (calledOutOn(db, user.id, start))
    return { ok: false, reason: `${user.name} has called out sick that day.` }
  if (!withinAvailability(user, start, end))
    return { ok: false, reason: `The lesson is outside ${user.name}'s weekly availability.` }
  const c = overlappingLesson(db, user.id, start, end, excludeId)
  if (c)
    return { ok: false, reason: `${user.name} already has an overlapping lesson.`, conflict: c }
  return { ok: true }
}

export const instructors = (db: DB) => db.users.filter((u) => u.role === 'instructor')
export const activeInstructors = (db: DB) => instructors(db).filter((u) => u.active)
export const owner = (db: DB) => db.users.find((u) => u.role === 'owner')!
export const userById = (db: DB, id: string | null | undefined) => db.users.find((u) => u.id === id)

export function freeInstructorsFor(db: DB, lesson: Lesson): User[] {
  return activeInstructors(db).filter(
    (u) => !holds(lesson, u.id) && checkFree(db, u, lesson.start, lesson.end, lesson.id).ok,
  )
}

export function lessonsOnDay(db: DB, userId: string, ts: number, excludeId?: string): number {
  const k = dayKey(ts)
  return db.lessons.filter(
    (l) => l.id !== excludeId && !l.cancelled && holds(l, userId) && dayKey(l.start) === k,
  ).length
}

export function lessonsInWeek(db: DB, userId: string, ts: number): number {
  const ws = startOfWeek(ts)
  return db.lessons.filter(
    (l) => !l.cancelled && holds(l, userId) && l.start >= ws && l.start < ws + 7 * DAY,
  ).length
}

/** Notes naming each instructor preference the lesson does not fit (informational, never blocks). */
export function preferenceMismatches(db: DB, user: User, lesson: Lesson): string[] {
  const notes: string[] = []
  const prefs = user.preferences
  const groups = new Set(lesson.clients.filter((c) => c.age != null).map((c) => ageGroupOf(c.age!)))
  const badGroups = [...groups].filter((g) => !prefs.ageGroups.includes(g))
  if (badGroups.length)
    notes.push(
      `Age group: prefers ${prefs.ageGroups.join(', ') || 'none'}; lesson has ${badGroups.join(', ')}`,
    )
  const skills = new Set(lesson.clients.map((c) => c.skillLevel).filter(Boolean))
  const badSkills = [...skills].filter((s) => !prefs.skillLevels.includes(s!))
  if (badSkills.length)
    notes.push(
      `Skill level: prefers ${prefs.skillLevels.join(', ') || 'none'}; lesson has ${badSkills.join(', ')}`,
    )
  const sameDay = lessonsOnDay(db, user.id, lesson.start, lesson.id)
  if (sameDay + 1 > prefs.maxLessonsPerDay)
    notes.push(
      `Most lessons per day: ${prefs.maxLessonsPerDay}; this would be lesson ${sameDay + 1} that day`,
    )
  return notes
}

export interface Suggestion {
  user: User
  weekCount: number
  mismatches: string[]
  previous: boolean
}

/** UC-1 step 5 / UC-4 step 6: free instructors, repeat client's previous instructor first, then lightest week. */
export function suggestInstructors(
  db: DB,
  lesson: Lesson,
  previousIds: string[] = [],
): Suggestion[] {
  return freeInstructorsFor(db, lesson)
    .map((user) => ({
      user,
      weekCount: lessonsInWeek(db, user.id, lesson.start),
      mismatches: preferenceMismatches(db, user, lesson),
      previous: previousIds.includes(user.id),
    }))
    .sort(
      (a, b) =>
        Number(b.previous) - Number(a.previous) ||
        a.weekCount - b.weekCount ||
        a.mismatches.length - b.mismatches.length ||
        a.user.name.localeCompare(b.user.name),
    )
}

export interface RepeatMatch {
  clientName: string
  lesson: Lesson
  instructorIds: string[]
}

/** UC-1 A2: past lessons with a client of the same first and last name (name match only). */
export function repeatClientMatches(db: DB, lesson: Lesson): RepeatMatch[] {
  const out: RepeatMatch[] = []
  for (const c of lesson.clients) {
    const key = `${c.firstName} ${c.lastName}`.trim().toLowerCase()
    if (!key) continue
    const past = db.lessons
      .filter(
        (l) =>
          l.id !== lesson.id &&
          !l.cancelled &&
          l.start < lesson.start &&
          l.clients.some((pc) => `${pc.firstName} ${pc.lastName}`.trim().toLowerCase() === key),
      )
      .sort((a, b) => b.start - a.start)
    if (past[0])
      out.push({
        clientName: `${c.firstName} ${c.lastName}`,
        lesson: past[0],
        instructorIds: instructorIds(past[0]),
      })
  }
  return out
}

export function clientSearch(db: DB, first: string, last: string, now: number): Lesson[] {
  const f = first.trim().toLowerCase()
  const l = last.trim().toLowerCase()
  return db.lessons
    .filter((x) => x.start < now)
    .filter((x) =>
      x.clients.some(
        (c) => (!f || c.firstName.toLowerCase() === f) && (!l || c.lastName.toLowerCase() === l),
      ),
    )
    .sort((a, b) => b.start - a.start)
}

/** Acceptance deadline: 24h before the start; if that has passed (late assignment) give 2 hours, never past the start. */
export function acceptanceDeadline(start: number, now: number): number {
  const normal = start - ACCEPT_WINDOW
  if (normal > now) return normal
  return Math.min(start, now + 2 * HOUR)
}

export const clientNames = (l: Lesson) =>
  l.clients
    .map((c) => `${c.firstName} ${c.lastName}`.trim())
    .filter(Boolean)
    .join(', ') || 'Not provided'
