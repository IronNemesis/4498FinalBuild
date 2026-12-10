import fs from 'node:fs'
const report = JSON.parse(fs.readFileSync('docs/model-evaluation.json', 'utf8'))
const lines = [
  '# Live model/application evaluation',
  '',
  `Run started: ${report.testedAt}.`,
  '',
  'Each model ran all five normal and three edge application cases against the deployed backend with additive synthetic fixtures. Each full suite used seven recommendation invocations because N3 refines once, while E1 and E2 exercise fixed guardrails without inference. These are application-case outcomes, not a statistical model-accuracy benchmark. The shared synthetic schedule evolved between models, so this is not a controlled accuracy comparison. No GroupMe posts were sent.',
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
  '## Choice and limits',
  '',
  'Haiku 5.5 is the default because both models passed the checks and Haiku used about sixteen times less estimated token cost in this sample. Sonnet remains selectable for comparison. Timing varies by network, model load, forecast request and structured-output cold starts; this small sample does not establish a stable speed ranking.',
  '',
  'The earlier unconstrained-output evaluation is retained in evaluation-before-structured.json: Haiku passed 7/8, with malformed JSON on a two-instructor session; Sonnet passed 8/8. The response-schema change brought the observed Haiku outcome to 8/8. Earlier token totals exclude the failed response, so do not use them for a complete before/after cost claim.',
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
const ratio=report.models[1].estimatedCost/report.models[0].estimatedCost
fs.writeFileSync('docs/MODEL_COMPARISON.md', lines.map(l=>l.replace('about sixteen times', `about ${ratio.toFixed(1)} times`)).join('\n'))
