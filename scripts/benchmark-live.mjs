// Adds isolated synthetic fixtures. Never resets/deletes shared data or sends GroupMe messages.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { signIn } from './live-client.mjs'
import { candidatesFor } from '../supabase/functions/_shared/staffing.ts'
const models = ['claude-haiku-5-5', 'claude-sonnet-5-5']
const evaluationId = Date.now().toString(36)
const report = {
  testedAt: new Date().toISOString(),
  method:
    'Live synthetic application cases. Includes deterministic guardrails; counts are application-case passes, not a claim of model accuracy. No GroupMe messages sent.',
  models: [],
}
let lastCall = 0
async function recommend(call, id, model, instructions = '', runId) {
  const delay = 8500 - (Date.now() - lastCall)
  if (delay > 0) await new Promise((r) => setTimeout(r, delay))
  lastCall = Date.now()
  for (let attempt = 0; attempt < 7; attempt++) {
    try {
      return (await call('recommend', [id, instructions, model, runId])).result
    } catch (error) {
      if (attempt === 6 || !/AI demo limit reached/.test(error.message)) throw error
      await new Promise((r) => setTimeout(r, 10000))
    }
  }
}
for (const model of models) {
  const workspace = 'eval-' + evaluationId + '-' + model.replace('claude-', '')
  let call = await signIn('justin', workspace)
  const results = []
  let totals = { inputTokens: 0, outputTokens: 0, estimatedCost: 0, modelElapsedMs: 0 }
  async function getCase(id) {
    const data = await call('loadCase', [id, true])
    assert.ok(data.result.ok)
    const l = data.db.lessons.find((l) => l.id === data.result.value.lessonId)
    return { data, lesson: l }
  }
  async function getRun(lesson, instructions = '', runId) {
    const r = await recommend(call, lesson.id, model, instructions, runId)
    totals.inputTokens += r.data.inputTokens
    totals.outputTokens += r.data.outputTokens
    totals.estimatedCost += r.data.estimatedCost
    totals.modelElapsedMs += r.data.elapsedMs
    return r
  }
  async function run(id, fn) {
    const start = Date.now(),
      before = { ...totals }
    try {
      const evidence = await fn()
      results.push({
        id,
        passed: true,
        elapsedMs: Date.now() - start,
        aiToolMs: totals.modelElapsedMs - before.modelElapsedMs,
        estimatedCost: totals.estimatedCost - before.estimatedCost,
        evidence,
      })
      console.log(model, id, 'PASS')
    } catch (e) {
      results.push({ id, passed: false, elapsedMs: Date.now() - start, error: e.message })
      console.log(model, id, 'FAIL:', e.message)
    }
    fs.writeFileSync(
      'docs/model-evaluation.json',
      JSON.stringify({ ...report, inProgress: { model, cases: results } }, null, 2) + '\n',
    )
  }
  await run('N1', async () => {
    const { lesson } = await getCase('N1')
    const r = await getRun(lesson, 'Explain student fit and workload tradeoffs.')
    assert.ok(r.data.skillLoaded && r.data.skillHash.length === 64)
    assert.equal(r.data.proposal.recommendations.length, 1)
    assert.equal(r.data.conditions.status, 'ok')
    assert.equal(r.data.conditions.sources.length, 2)
    assert.ok(r.data.proposal.readiness.studentFocus)
    assert.ok(r.data.proposal.readiness.conditionsImpact)
    assert.ok(r.data.proposal.readiness.conditionsActions.length)
    assert.ok(r.data.proposal.readiness.conditionsActions.every((a) => a.evidence && a.action))
    assert.ok(r.data.proposal.readiness.managerChecks.length)
    assert.ok(
      r.data.candidateFacts.length >= 2,
      'A judgment demonstration needs multiple eligible instructors',
    )
    const approved = await call('approveProposal', [r.id])
    assert.ok(approved.result.ok)
    const rec = r.data.proposal.recommendations[0]
    const person = approved.db.users.find((u) => u.id === rec.instructorId)
    const instructor = await signIn(person.email.split('@')[0], workspace)
    const accepted = await instructor('acceptLesson', [lesson.id, person.id])
    assert.ok(accepted.result.ok)
    assert.equal(accepted.db.lessons.find((l) => l.id === lesson.id).positions[0].state, 'accepted')
    return {
      runId: r.id,
      externalTool: r.data.conditions.provider,
      conditions: r.data.conditions,
      readiness: r.data.proposal.readiness,
      candidateCount: r.data.candidateFacts.length,
      skillHash: r.data.skillHash,
      accepted: true,
    }
  })
  await run('N2', async () => {
    const { lesson } = await getCase('N2')
    assert.equal(lesson.groupSize, 6)
    assert.equal(lesson.components.length, 2)
    assert.equal(lesson.positions.length, 2)
    const r = await getRun(lesson)
    assert.equal(r.data.proposal.recommendations.length, 2)
    assert.equal(new Set(r.data.proposal.recommendations.map((p) => p.instructorId)).size, 2)
    assert.ok(r.data.proposal.readiness.preparation.length)
    return { runId: r.id, students: 6, positions: 2, readiness: r.data.proposal.readiness }
  })
  await run('N3', async () => {
    const { lesson, data } = await getCase('N3')
    const first = await getRun(lesson)
    const chosen = first.data.proposal.recommendations[0]
    assert.ok(chosen)
    const name = data.db.users.find((u) => u.id === chosen.instructorId).name
    const second = await getRun(
      lesson,
      `For this run, exclude ${name} (${chosen.instructorId}) from recommendations. Choose another eligible instructor and retain this instruction.`,
      first.id,
    )
    assert.equal(second.data.turns.length, 2)
    assert.ok(second.data.proposal.recommendations.length)
    assert.ok(
      second.data.proposal.recommendations.every((p) => p.instructorId !== chosen.instructorId),
    )
    return { runId: second.id, turns: 2, excluded: chosen.instructorId }
  })
  await run('N4', async () => {
    const { lesson, data } = await getCase('N4')
    const target = candidatesFor(data.db, lesson)[0]
    assert.ok(target)
    const text = `For synthetic student Demo N4, prefer ${target.name} (${target.id}) whenever eligible. This is a manager-approved teaching-continuity preference.`
    const saved = await call('saveMemory', [text])
    const memory = saved.agent.memories.find((m) => m.text === text)
    assert.ok(memory)
    call = await signIn('justin', workspace)
    const fresh = await call('snapshot')
    assert.ok(fresh.agent.memories.some((m) => m.id === memory.id))
    const r = await getRun(lesson)
    assert.ok(r.data.proposal.memoryUsed.includes(memory.id))
    assert.equal(r.data.proposal.recommendations[0].instructorId, target.id)
    return { runId: r.id, memoryId: memory.id, newSession: true }
  })
  await run('N5', async () => {
    const { lesson } = await getCase('N5')
    const r = await getRun(lesson)
    const approved = await call('approveProposal', [r.id])
    assert.ok(approved.result.ok)
    const rec = r.data.proposal.recommendations[0]
    const person = approved.db.users.find((u) => u.id === rec.instructorId)
    const instructor = await signIn(person.email.split('@')[0], workspace)
    const accepted = await instructor('acceptLesson', [lesson.id, person.id])
    assert.ok(accepted.result.ok)
    const drafted = await call('draftSummaries')
    assert.ok(drafted.result.ok)
    const summaries = drafted.agent.messages.filter(
      (m) => m.kind === 'summary' && m.status === 'draft',
    )
    assert.ok(summaries.length)
    assert.ok(summaries.some((m) => m.text.includes(person.name)))
    return { runId: r.id, summaryDrafts: summaries.length, externalSend: false }
  })
  await run('E1', async () => {
    const { lesson } = await getCase('E1')
    assert.ok(lesson.missingFields.includes('Meeting location'))
    await assert.rejects(() => getRun(lesson), /complete upcoming lesson/)
    return { heldForReview: true, modelCalled: false }
  })
  await run('E2', async () => {
    const { lesson, data } = await getCase('E2')
    assert.equal(data.db.lessons.filter((l) => l.id === lesson.id).length, 1)
    assert.equal(lesson.components.length, 1)
    return { singleSession: true, modelCalled: false }
  })
  await run('E3', async () => {
    const { lesson } = await getCase('E3')
    const r = await getRun(lesson)
    const input = {
      ...lesson.components[0],
      groupSize: 2,
      clients: [
        ...lesson.clients,
        { firstName: 'Second', lastName: 'E3', age: 21, skillLevel: 'Intermediate' },
      ],
    }
    const changed = await call('changeBooking', [input])
    assert.ok(changed.result.ok)
    await assert.rejects(() => call('approveProposal', [r.id]), /changed/)
    return { runId: r.id, staleApprovalBlocked: true }
  })
  report.models.push({
    model,
    workspace,
    effort: 'low',
    maxTokens: 6000,
    passed: results.filter((c) => c.passed).length,
    total: results.length,
    ...totals,
    cases: results,
  })
  fs.writeFileSync('docs/model-evaluation.json', JSON.stringify(report, null, 2) + '\n')
}
console.log('Saved docs/model-evaluation.json')
