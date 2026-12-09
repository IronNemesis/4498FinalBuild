// Simulated email delivery. Every message lands in the demo "Outbox".
import type { DB, Email, Lesson, User } from './types.ts'
import { fmtDateTime, fmtRange, fmtDate } from './time.ts'
import { clientNames, instructorsRequired } from './rules.ts'

export function nextId(db: DB, prefix: string): string {
  db.seq += 1
  return `${prefix}${db.seq.toString(36)}`
}

/** Returns false when delivery fails (the recipient's address is set to bounce in the demo panel). */
export function sendEmail(
  db: DB,
  to: User,
  subject: string,
  body: string,
  at: number,
  extra: Partial<Pick<Email, 'link' | 'lessonId'>> = {},
): boolean {
  const delivered = !to.emailBounces
  db.emails.unshift({
    id: nextId(db, 'm'),
    to: to.email,
    toName: to.name,
    subject,
    body,
    at,
    delivered,
    ...extra,
  })
  if (db.emails.length > 400) db.emails.length = 400
  return delivered
}

export function lessonLine(l: Lesson): string {
  return `${fmtDate(l.start)}, ${fmtRange(l.start, l.end)} · ${l.type} · ${l.groupSize} student${l.groupSize === 1 ? '' : 's'} · ${l.location || 'Location not provided'}`
}

export function lessonBlock(l: Lesson): string {
  return [
    `Booking #${l.bookingNumber}`,
    `When: ${fmtDate(l.start)}, ${fmtRange(l.start, l.end)}`,
    `Type: ${l.type}`,
    `Group size: ${l.groupSize} (${instructorsRequired(l.groupSize)} instructor${instructorsRequired(l.groupSize) > 1 ? 's' : ''} required)`,
    `Meeting location: ${l.location || 'Not provided'}`,
    `Clients: ${clientNames(l)}`,
    l.customerNotes ? `Customer notes: ${l.customerNotes}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

export const deadlineLine = (deadline: number) => `Please accept by ${fmtDateTime(deadline)}.`
