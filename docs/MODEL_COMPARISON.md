# Live model/application evaluation

Run started: 2026-12-11T21:57:29.760Z.

Each model ran all five normal and three edge application cases against the deployed backend in a separate evaluation workspace with the same seed and case order. Both use explicit low effort and a 6,000-token ceiling, including thinking tokens. Readiness output was checked for student focus, forecast implications and manager checks. Each full suite used seven recommendation invocations because N3 refines once, while E1 and E2 exercise fixed guardrails without inference. These are application-case outcomes, not a statistical model-accuracy benchmark. Forecasts were retrieved live and may vary; this small sample is not a statistical accuracy comparison. No GroupMe posts were sent.

| Model | Cases passed | Sum of 7 AI + tool calls | Mean AI + tool call | Token cost estimate (suite) | Mean token cost / inference |
|---|---:|---:|---:|---:|---:|
| claude-haiku-5-5 | 8/8 | 77.66 s | 11.09 s | $0.010479 | $0.001497 |
| claude-sonnet-5-5 | 8/8 | 55.15 s | 7.88 s | $0.142928 | $0.020418 |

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

## Per-case AI + tool time and token cost

AI + tool time below is measured inside the server; N3 includes both original and refinement calls. Separate end-to-end wall times in the JSON include setup, authentication and deliberate rate-limit pacing/retries.

| Case | Haiku seconds | Sonnet seconds | Haiku token cost | Sonnet token cost |
|---|---:|---:|---:|---:|
| N1 | 15.43 | 10.83 | $0.001346 | $0.019642 |
| N2 | 12.45 | 10.19 | $0.001524 | $0.021844 |
| N3 | 23.99 | 17.39 | $0.003144 | $0.041274 |
| N4 | 12.16 | 10.95 | $0.001350 | $0.019752 |
| N5 | 12.11 | 14.34 | $0.001324 | $0.020458 |
| E1 | 1.33 | 0.79 | $0.000000 | $0.000000 |
| E2 | 0.58 | 0.58 | $0.000000 | $0.000000 |
| E3 | 23.66 | 17.35 | $0.001791 | $0.019958 |

## Choice and limits

Haiku 5.5 is the default because both models passed the checks and Haiku used about 13.6 times less estimated token cost in this sample. Sonnet remains selectable for comparison. Timing varies by network, model load, forecast request and structured-output cold starts; this small sample does not establish a stable speed ranking.

The initial redesign attempt is retained in redesign-initial-evaluation.json: it exposed an output-token ceiling failure before explicit effort/budget tuning. It is a partial diagnostic, not a comparable complete suite. redesign-validation-evaluation.json records a later rejected assignment structure; the response contract was then tightened to one keyed choice per position before the final suite. The earlier unconstrained-output evaluation is retained in evaluation-before-structured.json: Haiku passed 7/8, with malformed JSON on a two-instructor session; Sonnet passed 8/8. The response-schema change brought the observed Haiku outcome to 8/8. Earlier token totals exclude the failed response, so do not use them for a complete before/after cost claim.

Cost calculation uses provider-reported input/output tokens and published USD rates as checked December 9, 2026: Haiku 5.5 $0.10/$0.50 per million input/output tokens; Sonnet 5.5 $2/$10. No prompt caching is configured. Estimates exclude hosting, human review time and other provider charges. Source: https://platform.claude.com/docs/en/about-claude/pricing

The per-case wall-clock values in JSON include deliberate harness pacing to respect the 8/minute inference cap. The AI + tool duration is measured separately inside the server.

## Manual baseline still to record

A teammate should time the same N1 selection by hand using the availability, preference, history and workload screens, including writing a short justification. Record the measured seconds and any errors here before presenting. No human baseline is invented. AI times exclude the human approval/acceptance wait.
