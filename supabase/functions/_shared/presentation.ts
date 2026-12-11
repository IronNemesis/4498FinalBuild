import type { Lesson } from './domain/types.ts'
import { fmtDate, fmtTime } from './domain/time.ts'

export function practiceCase(lesson: Lesson): string | null {
  const fixture = /^(N[1-5]|E[1-3])-/.exec(lesson.bookingNumber)?.[1]
  if (fixture) return fixture
  if (lesson.bookingNumber.startsWith('AI-SMOKE-')) return 'AI test'
  if (lesson.id === 'lreview' && lesson.source === 'Seed data') return 'Sample error'
  return null
}
export function cleanMeetingLocation(location: string): string {
  return location.replace(/\s*\[demo [^\]]+\]/g, '').trim()
}
export function lessonOptionLabel(lesson: Lesson): string {
  const practice = practiceCase(lesson)
  const people =
    lesson.groupSize === 1 && lesson.clients[0]
      ? `${lesson.clients[0].firstName} ${lesson.clients[0].lastName}`.trim()
      : `${lesson.groupSize} students`
  const location = cleanMeetingLocation(lesson.location).split(' – ')[0] || 'Location needed'
  return `${fmtDate(lesson.start)}, ${fmtTime(lesson.start)} · ${lesson.type} · ${people} · ${location}${practice ? ` · Practice ${practice}` : ''}`
}
export function lessonOptions(lessons: Lesson[]) {
  const labels = lessons.map(lessonOptionLabel)
  const counts = new Map<string, number>()
  for (const label of labels) counts.set(label, (counts.get(label) || 0) + 1)
  const seen = new Map<string, number>()
  return lessons.map((lesson, index) => {
    const label = labels[index]
    const occurrence = (seen.get(label) || 0) + 1
    seen.set(label, occurrence)
    return { lesson, label: counts.get(label)! > 1 ? `${label} · Copy ${occurrence}` : label }
  })
}
export function reviewGroups(lessons: Lesson[]) {
  const missing = lessons.filter((l) => l.missingFields.length > 0)
  return {
    normal: missing.filter((l) => !practiceCase(l)),
    practice: missing.filter((l) => !!practiceCase(l)),
  }
}
