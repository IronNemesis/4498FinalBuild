// Additive live checks. Never calls a send endpoint or resets a schedule.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { signIn } from './live-client.mjs'
const practice = await signIn('justin', 'practice'),
  presentation = await signIn('justin', 'presentation')
const before = await presentation('snapshot')
const loaded = await practice('loadCase', ['N1'])
const id = loaded.result.value.lessonId
let snapshot = loaded,
  child
for (let attempt = 0; attempt < 25; attempt++) {
  snapshot = await practice('snapshot')
  child = snapshot.agent.runs.find((r) => r.lesson_id === id && r.status === 'proposed')
  if (child) break
  const job = snapshot.agent.work.find((w) => w.lesson_id === id)
  if (job?.status === 'failed') throw new Error(job.error)
  await new Promise((r) => setTimeout(r, 2500))
}
assert.ok(child, 'Automatic preparation must produce a review without a manual recommend call')
assert.equal(child.data.trigger, 'automatic')
const lesson = snapshot.db.lessons.find((l) => l.id === id)
assert.ok(lesson.positions.every((p) => !p.instructorId))
assert.equal(child.data.conditions.status, 'ok')
assert.ok(child.data.proposal.readiness.studentFocus)
assert.equal((await presentation('snapshot')).db.lessons.length, before.db.lessons.length)
console.log('PASS automatic preparation, human checkpoint, and workspace isolation')
const workspace = 'eval-qa-' + Date.now().toString(36)
const qa = await signIn('justin', workspace)
const input = {
  ...lesson.components[0],
  bookingNumber: 'ADULT-' + Date.now().toString(36),
  clients: [{ firstName: 'Adult', lastName: 'Contrast', age: 30, skillLevel: 'Intermediate' }],
  customerNotes: 'An intermediate adult returning for skill development.',
}
const imported = await qa('importBooking', [input])
assert.ok(imported.result.ok)
const adultLesson = imported.db.lessons.find((l) => l.bookingNumber === input.bookingNumber)
const adult = (await qa('recommend', [adultLesson.id])).result
assert.equal(adult.data.conditions.start, child.data.conditions.start)
assert.equal(adult.data.conditions.end, child.data.conditions.end)
assert.deepEqual(adult.data.conditions.location, child.data.conditions.location)
assert.notEqual(
  adult.data.proposal.readiness.studentFocus,
  child.data.proposal.readiness.studentFocus,
)
fs.writeFileSync(
  'docs/student-contrast.json',
  JSON.stringify(
    {
      testedAt: new Date().toISOString(),
      method:
        'Actual live runs for beginner child and intermediate adult at the same beach and lesson window. Separate fresh workspaces; live forecasts were fetched for each and can vary. This illustrates adaptation, not a controlled accuracy benchmark.',
      child: { runId: child.id, conditions: child.data.conditions, proposal: child.data.proposal },
      adult: { runId: adult.id, conditions: adult.data.conditions, proposal: adult.data.proposal },
    },
    null,
    2,
  ) + '\n',
)
console.log('PASS paired student-specific readiness briefs at the same beach/time')
const approved = await qa('approveProposal', [adult.id])
assert.ok(approved.result.ok)
const message = approved.agent.messages.find((m) => m.kind === 'staffing' && m.status === 'draft')
assert.ok(message)
assert.equal((await qa('reviewMessages', [[message.id]])).result.ok, true)
const rec = adult.data.proposal.recommendations[0],
  person = approved.db.users.find((u) => u.id === rec.instructorId)
const instructor = await signIn(person.email.split('@')[0], workspace)
assert.ok((await instructor('acceptLesson', [adultLesson.id, person.id])).result.ok)
await assert.rejects(() => qa('reviewMessages', [[message.id]]), /schedule changed/)
console.log(
  'PASS assignment/acceptance separation and stale outbound-draft blocking without a send attempt',
)
const text = 'For QA student only, prioritize eligible beginner-child preferences over workload.'
const first = await qa('saveMemory', [text]),
  second = await qa('saveMemory', ['  ' + text + '  '])
assert.equal(second.agent.memories.length, 1)
assert.equal(first.agent.memories[0].id, second.agent.memories[0].id)
const newSession = await signIn('justin', workspace)
assert.equal((await newSession('snapshot')).agent.memories.length, 1)
console.log('PASS idempotent saved preference and cross-session persistence')
fs.writeFileSync(
  'docs/redesign-verification.json',
  JSON.stringify(
    {
      testedAt: new Date().toISOString(),
      workspace,
      checks: {
        automaticPreparation: true,
        humanCheckpoint: true,
        presentationIsolation: true,
        studentContrast: true,
        staleMessageBlocked: true,
        memoryDeduplication: true,
        newSessionMemory: true,
      },
      externalMessagesSent: 0,
    },
    null,
    2,
  ) + '\n',
)
