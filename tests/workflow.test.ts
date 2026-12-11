import test from 'node:test'
import assert from 'node:assert/strict'
import {
  workspaceSeed,
  needsProposal,
  summaryFingerprint,
  staffingText,
} from '../supabase/functions/_shared/workflow.ts'
import { summaryTexts } from '../supabase/functions/_shared/summaries.ts'
import { combine, dayKey, addDays } from '../supabase/functions/_shared/domain/time.ts'
const now = combine('2026-12-11', '10:00')
test('presentation has a small valid workload and practice fixtures cannot inflate it', () => {
  const presentation = workspaceSeed('presentation', now),
    practice = workspaceSeed('practice', now)
  assert.ok(presentation.lessons.length < 15)
  assert.ok(presentation.lessons.some((l) => needsProposal(l, now)))
  assert.ok(practice.lessons.every((l) => l.end < now))
  practice.lessons.push(structuredClone(presentation.lessons[0]))
  assert.ok(presentation.lessons.length !== practice.lessons.length)
  assert.ok(presentation.lessons.every((l) => l.location && l.missingFields.length === 0))
})
test('changing a confirmed schedule invalidates the digest while unrelated days do not', () => {
  const db = workspaceSeed('presentation', now),
    day = dayKey(addDays(now, 1))
  const before = summaryFingerprint(db, day)
  const other = db.lessons.find((l) => dayKey(l.start) !== day)!
  other.version++
  assert.equal(summaryFingerprint(db, day), before)
  const target = db.lessons.find((l) => dayKey(l.start) === day)!
  target.version++
  assert.notEqual(summaryFingerprint(db, day), before)
})
test('staffing preview is an acceptance request with a workspace-aware link and no customer contacts', () => {
  const db = workspaceSeed('presentation', now),
    l = db.lessons.find((l) => needsProposal(l, now))!
  const text = staffingText(db, l, { [l.positions[0].id]: 'maya' }, 'practice')
  assert.ok(text.includes('Maya Torres'))
  assert.ok(text.includes('workspace=practice'))
  assert.ok(text.includes('accept or decline'))
  assert.ok(!text.includes(l.contact?.email || '@example.com'))
})
test('daily digest excludes pending assignments and includes only confirmed work', () => {
  const db = workspaceSeed('presentation', now),
    tomorrow = dayKey(addDays(now, 1))
  db.lessons = db.lessons.filter((l) => dayKey(l.start) === tomorrow)
  const l = db.lessons[0]
  assert.ok(l)
  db.lessons = [l]
  l.positions = [{ ...l.positions[0], instructorId: 'maya', state: 'assigned' }]
  const pending = summaryTexts(db, now).join('\n')
  assert.ok(pending.includes('Maya Torres: No confirmed lessons.'))
  l.positions[0].state = 'accepted'
  assert.ok(!summaryTexts(db, now).join('\n').includes('Maya Torres: No confirmed lessons.'))
})

test('provider slot-keyed output becomes one explicit choice per supplied position', async () => {
  const { normalizeProposal } = await import('../supabase/functions/_shared/staffing.ts')
  const out = normalizeProposal({
    summary: 'Review required',
    recommendations: {
      p1: { instructorId: 'maya', reason: 'Student fit', tradeoff: 'More work' },
      p2: null,
    },
    memoryUsed: [],
    needsReview: true,
    question: null,
  })
  assert.deepEqual(out.recommendations, [
    { positionId: 'p1', instructorId: 'maya', reason: 'Student fit', tradeoff: 'More work' },
  ])
})
