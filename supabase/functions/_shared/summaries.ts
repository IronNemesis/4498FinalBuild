import type { DB } from './domain/types.ts'
import { addDays, dayKey, fmtRange } from './domain/time.ts'
export function summaryTexts(db: DB, now: number, workspace = 'presentation'): string[] {
  const tomorrow = dayKey(addDays(now, 1)),
    heading = `Central Coast Surf School — ${tomorrow}\nMy schedule: https://ironnemesis.github.io/4498FinalBuild/?workspace=${encodeURIComponent(workspace)}#/day/${tomorrow}`
  const lines = db.users
    .filter((u) => u.active && u.role === 'instructor')
    .map((u) => {
      const lessons = db.lessons
        .filter(
          (l) =>
            !l.cancelled &&
            dayKey(l.start) === tomorrow &&
            l.positions.some((p) => p.state === 'accepted' && p.instructorId === u.id),
        )
        .sort((a, b) => a.start - b.start)
      return `${u.name}: ${lessons.length ? lessons.map((l) => `${fmtRange(l.start, l.end)} ${l.type}, ${l.groupSize} students, ${l.location.replace(/\s*\[demo [^\]]+\]/g, '').split(' – ')[0]}`).join('; ') : 'No confirmed lessons.'}`
    })
  const unconfirmed = db.lessons.filter(
    (l) =>
      !l.cancelled &&
      dayKey(l.start) === tomorrow &&
      l.positions.some((p) => p.state !== 'accepted'),
  )
  if (unconfirmed.length)
    lines.push(`Manager: ${unconfirmed.length} lesson(s) still need instructor confirmation.`)
  const chunks: string[] = []
  let text = heading
  for (const line of lines) {
    if ((text + '\n' + line).length > 950) {
      chunks.push(text)
      text = heading
    }
    text += '\n' + line
  }
  if (text !== heading) chunks.push(text)
  return chunks
}
