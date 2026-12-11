# Live model/application evaluation

Run started: 2026-12-10T00:14:37.459Z.

Each model ran all five normal and three edge application cases against the deployed backend with additive synthetic fixtures. Each full suite used seven recommendation invocations because N3 refines once, while E1 and E2 exercise fixed guardrails without inference. These are application-case outcomes, not a statistical model-accuracy benchmark. The shared synthetic schedule evolved between models, so this is not a controlled accuracy comparison. No GroupMe posts were sent.

| Model | Cases passed | Sum of 7 AI + tool calls | Mean AI + tool call | Token cost estimate (suite) | Mean token cost / inference |
|---|---:|---:|---:|---:|---:|
| claude-haiku-5-5 | 8/8 | 55.38 s | 7.91 s | $0.007127 | $0.001018 |
| claude-sonnet-5-5 | 8/8 | 39.66 s | 5.67 s | $0.083890 | $0.011984 |

## Case outcomes

| Case | Haiku | Sonnet |
|---|---|---|
| N1 | Pass | Pass |
| N2 | Pass | Pass |
| N3 | Pass | Pass |
| N4 | Pass | Pass |
| N5 | Pass | Pass |
| E1 | Pass | Pass |
| E2 | Pass | Pass |
| E3 | Pass | Pass |

## Choice and limits

Haiku 5.5 is the default because both models passed the checks and Haiku used about 11.8 times less estimated token cost in this sample. Sonnet remains selectable for comparison. Timing varies by network, model load, forecast request and structured-output cold starts; this small sample does not establish a stable speed ranking.

The earlier unconstrained-output evaluation is retained in evaluation-before-structured.json: Haiku passed 7/8, with malformed JSON on a two-instructor session; Sonnet passed 8/8. The response-schema change brought the observed Haiku outcome to 8/8. Earlier token totals exclude the failed response, so do not use them for a complete before/after cost claim.

Cost calculation uses provider-reported input/output tokens and published USD rates as checked December 9, 2026: Haiku 5.5 $0.10/$0.50 per million input/output tokens; Sonnet 5.5 $2/$10. No prompt caching is configured. Estimates exclude hosting, human review time and other provider charges. Source: https://platform.claude.com/docs/en/about-claude/pricing

The per-case wall-clock values in JSON include deliberate harness pacing to respect the 8/minute inference cap. The AI + tool duration is measured separately inside the server.

## Before and after: efficiency change

Change: the default recommendation model was switched from Sonnet 5.5 to Haiku 5.5 after both passed the same eight cases, with a response schema enforcing the output format.

| | Before (Sonnet 5.5) | After (Haiku 5.5) |
|---|---:|---:|
| Cases passed | 8/8 | 8/8 |
| Token cost estimate per inference | $0.011984 | $0.001018 |
| Token cost estimate per full suite | $0.083890 | $0.007127 |
| Mean AI + tool time per inference | 5.67 s | 7.91 s |

Result: about 11.8 times cheaper per inference with the same pass count. It was not faster: Haiku averaged 2.24 s more per inference in this sample, which is small next to the human review step. The response schema matters to this change: before it, Haiku passed 7/8 (malformed JSON on a two-instructor session).

## Manual baseline still to record

A teammate should time the same N1 selection by hand using the availability, preference, history and workload screens, including writing a short justification. Record the measured seconds and any errors here before presenting. No human baseline is invented. AI times exclude the human approval/acceptance wait.
