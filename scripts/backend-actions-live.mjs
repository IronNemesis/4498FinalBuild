// Additive integration checks. No resets/deletions or external messages.
import assert from 'node:assert/strict'
import { signIn, url, key } from './live-client.mjs'
import { candidatesFor } from '../supabase/functions/_shared/staffing.ts'
const owner = await signIn()
const loaded = await owner('loadCase', ['N1'])
const lesson = loaded.db.lessons.find((l) => l.id === loaded.result.value.lessonId)
const candidate = candidatesFor(loaded.db, lesson)[0]
assert.ok(candidate)
const assigned = await owner('assignLesson', [
  lesson.id,
  { [lesson.positions[0].id]: candidate.id },
  lesson.version,
])
assert.ok(assigned.result.ok)
const instructor = await signIn(
  assigned.db.users.find((u) => u.id === candidate.id).email.split('@')[0],
)
const declined = await instructor('declineLesson', [lesson.id, candidate.id])
assert.ok(declined.result.ok)
const latest = await owner('snapshot')
const reopened = latest.db.lessons.find((l) => l.id === lesson.id)
assert.ok(reopened.releases.some((r) => r.reason === 'Instructor declined'))
assert.ok(candidatesFor(latest.db, reopened).every((c) => c.id !== candidate.id))
const date = lesson.components[0].date
const moved = await owner('rescheduleLesson', [lesson.id, date, '15:00', false])
assert.ok(moved.result.ok)
const updated = moved.db.lessons.find((l) => l.id === lesson.id)
assert.equal(updated.components[0].startTime, '15:00')
const repeated = await owner('changeBooking', [updated.components[0]])
assert.ok(repeated.result.ok)
assert.equal(repeated.db.lessons.find((l) => l.id === lesson.id).start, updated.start)
const email = `integration-${Date.now()}@centralcoastsurf.test`
const created = await owner('createInstructor', ['Integration Check', email, '8055550199'])
assert.ok(created.result.ok)
const invite = created.db.emails.find(
  (m) => m.to === email && m.link?.path.startsWith('/set-password/'),
)
assert.ok(invite)
const token = invite.link.path.split('/').pop()
async function guest(action, args) {
  const r = await fetch(url + '/functions/v1/scheduling-api', {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, args }),
  })
  const data = await r.json()
  if (!r.ok || data.error) throw new Error(data.error || `HTTP ${r.status}`)
  return data
}
const resolved = await guest('resolveInvite', [token])
assert.equal(resolved.result.email, email)
const activated = await guest('activateInvite', [token, 'surf1234'])
assert.equal(activated.result.email, email)
await assert.rejects(() => guest('resolveInvite', [token]), /invalid, expired or already used/)
const authenticated = await signIn(email.split('@')[0])
assert.ok((await authenticated('snapshot')).db.users.some((u) => u.email === email))
// Keep the test account record; deactivate it reversibly after the check.
const deactivated = await owner('updateInstructor', [
  created.result.value,
  { name: 'Integration Check', email, phone: '8055550199', active: false },
])
assert.ok(deactivated.result.ok)
console.log(
  'PASS: decline history, candidate exclusion, reschedule component consistency, secure invite activation, one-use tokens and authentication. Synthetic integration account retained inactive.',
)
