import test from 'node:test'
import assert from 'node:assert/strict'
import { seed } from '../supabase/functions/_shared/domain/seed.ts'
import { combine } from '../supabase/functions/_shared/domain/time.ts'
import {
  lessonOptionLabel,
  lessonOptions,
  reviewGroups,
} from '../supabase/functions/_shared/presentation.ts'
const now = combine('2026-12-11', '10:00')
const base = seed(now).lessons[0]
test('otherwise identical lesson choices remain distinguishable', () => {
  const options = lessonOptions([base, { ...base, id: 'another' }])
  assert.notEqual(options[0].label, options[1].label)
  assert.ok(options[1].label.endsWith('Copy 2'))
})
test('lesson choices show useful details without raw practice identifiers', () => {
  const label = lessonOptionLabel({
    ...base,
    type: 'Private (1-on-1)',
    groupSize: 1,
    clients: [{ firstName: 'Ava', lastName: 'Martinez', age: 11, skillLevel: 'Beginner' }],
    bookingNumber: 'N1-mxgt261u',
    location: 'Pismo Beach – Pier (south side) [demo mxgt261u]',
  })
  assert.ok(label.includes('Ava Martinez'))
  assert.ok(label.includes('Private'))
  assert.ok(label.includes('Pismo Beach'))
  assert.ok(!label.includes('mxgt261u'))
  assert.ok(!label.includes('1 students'))
})
test('deliberate missing-location exercises do not masquerade as normal booking failures', () => {
  const practice = {
    ...base,
    id: 'practice',
    bookingNumber: 'E1-mxgt261u',
    location: '',
    missingFields: ['Meeting location'],
  }
  const genuine = {
    ...base,
    id: 'genuine',
    bookingNumber: '800001',
    location: '',
    missingFields: ['Meeting location'],
  }
  const groups = reviewGroups([practice, genuine])
  assert.deepEqual(
    groups.normal.map((l) => l.id),
    ['genuine'],
  )
  assert.deepEqual(
    groups.practice.map((l) => l.id),
    ['practice'],
  )
})
test('a fresh normal demo does not automatically seed an incomplete booking', () => {
  assert.ok(seed(now).lessons.every((l) => l.location.trim() && l.missingFields.length === 0))
})

test('reopening a deliberately incomplete exercise reuses its existing booking', async () => {
  const { reusableFixture } = await import('../supabase/functions/_shared/fixtures.ts')
  const db = seed(now)
  const record = {
    ...structuredClone(base),
    id: 'existing-e1',
    bookingNumber: 'E1-mxgt261u',
    start: now + 86400000,
    end: now + 93600000,
    groupSize: 1,
    location: '',
    missingFields: ['Meeting location'],
    importedAt: now,
    positions: [{ ...base.positions[0], instructorId: null, state: 'unassigned' as const }],
  }
  db.lessons.push(record)
  assert.equal(reusableFixture(db, 'E1', now)?.id, 'existing-e1')
})
