import fs from 'node:fs'
const report = JSON.parse(fs.readFileSync('docs/model-evaluation.json', 'utf8'))
for (const model of report.models) {
 if (model.cases.some(c=>!Number.isFinite(c.aiToolMs)) || model.cases.reduce((sum,c)=>sum+c.aiToolMs,0)!==model.modelElapsedMs) throw new Error('Per-case server timing does not reconcile with model totals.')
}
const lines = [
  '# Live model/application evaluation',
  '',
  `Run started: ${report.testedAt}.`,
  '',
  'Each model ran all five normal and three edge application cases against the deployed backend in a separate evaluation workspace with the same seed and case order. Both use explicit low effort and a 6,000-token ceiling, including thinking tokens. Readiness output was checked for student focus, forecast implications and manager checks. Each full suite used seven recommendation invocations because N3 refines once, while E1 and E2 exercise fixed guardrails without inference. These are application-case outcomes, not a statistical model-accuracy benchmark. Forecasts were retrieved live and may vary; this small sample is not a statistical accuracy comparison. No GroupMe posts were sent.',
  '',
  '| Model | Cases passed | Sum of 7 AI + tool calls | Mean AI + tool call | Token cost estimate (suite) | Mean token cost / inference |',
  '|---|---:|---:|---:|---:|---:|',
]
for (const m of report.models)
  lines.push(
    `| ${m.model} | ${m.passed}/${m.total} | ${(m.modelElapsedMs / 1000).toFixed(2)} s | ${(m.modelElapsedMs / 7000).toFixed(2)} s | $${m.estimatedCost.toFixed(6)} | $${(m.estimatedCost / 7).toFixed(6)} |`,
  )
lines.push('', '## Case outcomes', '', '| Case | Haiku | Sonnet |', '|---|---|---|')
for (const c of report.models[0].cases)
  lines.push(
    `| ${c.id} | ${c.passed ? 'Pass' : 'Fail'} | ${report.models[1].cases.find((x) => x.id === c.id)?.passed ? 'Pass' : 'Fail'} |`,
  )
lines.push(
  '',
  '## Per-case AI + tool time and token cost',
  '',
  'AI + tool time below is measured inside the server; N3 includes both original and refinement calls. Separate end-to-end wall times in the JSON include setup, authentication and deliberate rate-limit pacing/retries.',
  '',
  '| Case | Haiku seconds | Sonnet seconds | Haiku token cost | Sonnet token cost |',
  '|---|---:|---:|---:|---:|',
)
for (const c of report.models[0].cases) {
  const other = report.models[1].cases.find((x) => x.id === c.id)
  lines.push(
    `| ${c.id} | ${(c.aiToolMs / 1000).toFixed(2)} | ${(other.aiToolMs / 1000).toFixed(2)} | $${(c.estimatedCost || 0).toFixed(6)} | $${(other.estimatedCost || 0).toFixed(6)} |`,
  )
}
lines.push(
  '',
  '## Choice and limits',
  '',
  'Haiku 5.5 is the default because both models passed the checks and Haiku used about sixteen times less estimated token cost in this sample. Sonnet remains selectable for comparison. Timing varies by network, model load, forecast request and structured-output cold starts; this small sample does not establish a stable speed ranking.',
  '',
  'The initial redesign attempt is retained in redesign-initial-evaluation.json: it exposed an output-token ceiling failure before explicit effort/budget tuning. It is a partial diagnostic, not a comparable complete suite. redesign-validation-evaluation.json records a later rejected assignment structure; the response contract was then tightened to one keyed choice per position before the final suite. The earlier unconstrained-output evaluation is retained in evaluation-before-structured.json: Haiku passed 7/8, with malformed JSON on a two-instructor session; Sonnet passed 8/8. The response-schema change brought the observed Haiku outcome to 8/8. Earlier token totals exclude the failed response, so do not use them for a complete before/after cost claim.',
  '',
  'Cost calculation uses provider-reported input/output tokens and published USD rates as checked December 9, 2026: Haiku 5.5 $0.10/$0.50 per million input/output tokens; Sonnet 5.5 $2/$10. No prompt caching is configured. Estimates exclude hosting, human review time and other provider charges. Source: https://platform.claude.com/docs/en/about-claude/pricing',
  '',
  'The per-case wall-clock values in JSON include deliberate harness pacing to respect the 8/minute inference cap. The AI + tool duration is measured separately inside the server.',
  '',
  '## Manual baseline still to record',
  '',
  'A teammate should time the same N1 selection by hand using the availability, preference, history and workload screens, including writing a short justification. Record the measured seconds and any errors here before presenting. No human baseline is invented. AI times exclude the human approval/acceptance wait.',
  '',
)
const ratio = report.models[1].estimatedCost / report.models[0].estimatedCost
fs.writeFileSync(
  'docs/MODEL_COMPARISON.md',
  lines.map((l) => l.replace('about sixteen times', `about ${ratio.toFixed(1)} times`)).join('\n'),
)
