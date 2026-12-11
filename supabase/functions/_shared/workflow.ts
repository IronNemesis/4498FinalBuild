import type { DB, Lesson } from './domain/types.ts'
import { seed } from './domain/seed.ts'
import { isOpen } from './domain/rules.ts'
import { dayKey, addDays, fmtDateTime } from './domain/time.ts'
export function workspaceSeed(workspace: string, now: number): DB {
  const db = seed(now)
  db.users.forEach((u) => {
    u.password = null
  })
  db.tokens = []
  db.emails = []
  if (workspace !== 'demo') {
    const past = db.lessons.filter((l) => l.end < now)
    const history = [...past.slice(0, 2), ...past.slice(-2)]
    const upcoming = db.lessons.filter((l) => l.start > now && !l.cancelled)
    // Small, deliberate presentation workload; practice/evaluation start with history only.
    db.lessons = workspace === 'presentation' ? [...history, ...upcoming.slice(0, 6)] : history
    if (workspace === 'presentation') {
      // Include a confirmed next-day lesson for the digest even when the demo opens late today.
      const tomorrow = dayKey(addDays(now, 1))
      const confirmed = upcoming.find(
        (l) => dayKey(l.start) === tomorrow && l.positions.every((p) => p.state === 'accepted'),
      )
      if (confirmed && !db.lessons.some((l) => l.id === confirmed.id)) db.lessons.push(confirmed)
    }
  }
  return db
}
export function needsProposal(lesson: Lesson, now: number) {
  return (
    !lesson.cancelled &&
    lesson.start > now &&
    !lesson.missingFields.length &&
    lesson.positions.some(isOpen)
  )
}
export function staffingText(
  db: DB,
  lesson: Lesson,
  picks: Record<string, string>,
  workspace: string,
) {
  const names = Object.values(picks)
    .map((id) => db.users.find((u) => u.id === id)?.name || 'Instructor')
    .join(', ')
  const location = lesson.location.replace(/\s*\[demo [^\]]+\]/g, '').trim()
  return `Assignment request: ${lesson.type}, ${fmtDateTime(lesson.start)}, ${lesson.groupSize} student${lesson.groupSize === 1 ? '' : 's'}, ${location}. Requested: ${names}. Please sign in to accept or decline: https://ironnemesis.github.io/4498FinalBuild/?workspace=${encodeURIComponent(workspace)}#/awaiting . Instructor acceptance is still pending.`
}
export function summaryFingerprint(db: DB, targetDay: string) {
  return JSON.stringify({
    people: db.users
      .filter((u) => u.active && u.role === 'instructor')
      .map((u) => [u.id, u.name])
      .sort(),
    lessons: db.lessons
      .filter((l) => dayKey(l.start) === targetDay)
      .map((l) => [
        l.id,
        l.version,
        l.cancelled,
        l.start,
        l.end,
        l.location,
        l.groupSize,
        l.positions,
      ])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  })
}
