# BUS4498 presentation runbook

Based on the course Final Team Build criteria, pages 1-5. Presentation: December 11, 2026. Ten-minute demo, followed by six-minute defense. Both partners present and answer questions. Build submission is due December 18 at 11:59 p.m.

## What earns the points

The build is 20 team points: working public frontend/database/server agent plus AI judgment (4); real external tool (3); recurring course-builder Skill used each invocation (3); within-run and across-session memory (3); approve/edit/reject checkpoint (3); five normal and three edge cases with reproducible HANDOFF steps (4).

The demo is 8 team points: clear problem/user/tasks (1); working live features (2); numerical model choice, efficiency and limits (2); evidence-backed defense (2); both partners answering and understanding design (1). The optional +1 efficiency-change bonus stays inside the eight-point cap. Do not spend the whole presentation on the interface: leave time for numbers and limits.

Part C adds up to two individual points: ask a relevant, specific question of up to four other teams, 0.5 per team, using your full name in Slido or aloud. Questions must reference something from their demo.

## Before class: prepare the actual demo

1. Open the public app: https://ironnemesis.github.io/4498FinalBuild/?workspace=practice#/agent . Owner login: `justin@centralcoastsurf.test` / `surf1234`. Keep Presentation clean; run all exercises in Practice. Do not reset or delete earlier evidence.
2. Keep an owner tab, a separate instructor tab, the GitHub Skill file, and docs/MODEL_COMPARISON.md ready. Select Practice in both app tabs. Seeded instructors use `surf1234`; switch the instructor tab to whichever person is recommended. Each tab has its own session.
3. Load N1, N4, N5 and E3 once in rehearsal to learn the exact controls. Loading an unfinished case reuses it; a ready old card does not prove a new API request occurred. For a fresh invocation after rehearsal, open Demo & diagnostics -> Model comparison & manual preparation, select the lesson and Haiku, and click Prepare comparison run. This manual control is for testing; normal new/changed bookings queue automatically.
4. In Saved preferences -> Add preference, save this exact N4 policy in an earlier session: `For synthetic student Demo N4, prioritize an eligible instructor who prefers beginner children over spreading workload. Availability and conflicts still take priority.` Sign out. During the presentation, sign back in and force a fresh N4 run after login so you can prove retrieval in a later session. Merely showing an old saved proposal is insufficient.
5. Prepare N5 before class: load it, review and assign, sign in as its instructor in Practice and accept. N5 stays tomorrow. Under Daily messages, Preview tomorrow now creates the daytime preview of what the 8 p.m. scheduler drafts. Leave it unposted. This lets you show the message checkpoint quickly.
6. Prepare E3's one-student proposal before class. Note its booking number, current student list and run. Do not change it until the edge-case demonstration. You will change the booking through Demo -> FareHarbor -> Change / cancel booking, then inspect the old run in diagnostics history.
7. Time a genuine manual baseline, record a backup of a real working run, and ask another team to follow HANDOFF. Instructions are below. These actions have not been fabricated by the build agent.
8. Confirm teammate contributions. GitHub check on December 11: collaborators are IronNemesis and AlexanderDominioni; only IronNemesis currently appears in the contributor list. Alex needs substantive work committed under his own identity before final submission. Real testing findings, a meaningful fix, or substantive documentation based on work he performed can contribute; do not manufacture authorship or contribution evidence.
9. Verify forecast sources report available, AI budget is not exhausted, and both accounts can sign in. If a provider is unavailable, say so and use the real recorded backup. Never claim a failed or cached lookup is a fresh successful call.

## Exactly how to use the ten minutes

### 0:00-0:40 - Aidan: problem and user

Show the small Presentation dashboard briefly, then switch to Practice.

Say: "We built this for Central Coast Surf School's owner and front desk. Without the app, they review bookings, check instructor availability and preferences, compare student fit, request coverage and chase acceptance. Our app prepares the decision and tracks it through confirmation. FareHarbor intake is simulated because we do not have access to the real account."

Do not imply that this description of the manual workflow is a measured time baseline. That measurement is separate.

### 0:40-1:15 - Alex: six primary tasks and responsibility

Say: "Code validates bookings and staffing ratios. Server tools retrieve roster facts and marine/weather forecasts. AI weighs eligible instructor tradeoffs and prepares a student-specific lesson brief. The owner reviews the proposal. The instructor accepts or declines. Fixed code drafts exact next-day schedules, and a person approves GroupMe delivery."

Name a deliberate boundary: "The agent does not decide whether a teaching spot is safe, cancel lessons automatically, or change real FareHarbor bookings."

### 1:15-3:45 - Both: one complete N1 story, with an N3-style refinement

1. Owner: Scheduling agent -> Demo & diagnostics -> Load N1. Open its Review inbox card. If it is already prepared from rehearsal, use the comparison control above to force a real fresh run; explain that distinction. While it prepares, explain that a new/changed booking normally starts this job automatically on the server.
2. Read the actual recommendation and its alternative aloud. Point to two competing factors in this specific output: student age/skill preferences, continuity evidence or workload. Say why a fixed availability filter cannot determine the best tradeoff. Do not recite a predetermined instructor name; the result can vary.
3. Point to the 11-year-old beginner profile, Forecast evidence, source statuses and retrieval time. Read one actual evidence-to-action pair, such as cool forecast air temperatures leading to planned warmth breaks. Explain: "The model combines the student's needs with external evidence and proposes preparation; the manager assesses the actual beach."
4. Expand Evidence, memory & execution details. Show Skill loaded and its hash; briefly show `agent/skills/recommend-instructors/SKILL.md` and builder provenance in the GitHub tab. Say: "This is generated with the course Skill Builder. Its exact instructions are supplied on every staffing invocation, rather than hoping the model remembers them."
5. Click Edit. Paste `For this run, exclude [the recommended instructor's name]. Retain this instruction and choose another eligible instructor.` Replace the bracketed name with the actual current choice. Click Refine same run. Expand evidence and point to both retained manager turns and the updated proposal. Say: "This is memory within one run; refinement uses its earlier context and proposal."
6. Show Approve, Edit and Reject. Leave GroupMe unchecked for this step. Click Approve & assign. Say: "Approval creates a pending request. It does not mark the instructor accepted."
7. In the instructor tab, choose the newly recommended account, keep Practice selected, open Awaiting acceptance, and accept that lesson. Return to the owner calendar or lesson details and show Accepted.

If preparation runs slowly, explain the roles and evidence while it runs. Do not launch many duplicate requests or spend time changing models live.

### 3:45-4:55 - Alex: across-session memory using N4

1. Show the N4 preference in Saved preferences. Sign out and back in as Justin in Practice.
2. Load N4. If its card already exists, force a fresh comparison run now, after this new login. Select N4 and Haiku in Model comparison & manual preparation -> Prepare comparison run.
3. In the new card, expand Evidence, memory & execution details. Show the saved preference text and whether it was applied. The new run should retrieve the relevant preference; unrelated preferences should remain unapplied.
4. Say: "The preference was saved in an earlier session and retrieved in this later run from Supabase. This is our agent's memory, not AGENTS.md, CLAUDE.md or a browser-only chat. The owner can inspect or archive it. It cannot override conflicts or unavailable instructors."

### 4:55-5:40 - Aidan: message checkpoint and useful automation

1. Daily messages -> Preview tomorrow now. Use the preconfirmed N5 lesson.
2. Point to confirmed work, empty schedules, unconfirmed-coverage flag and the authenticated daily-schedule link.
3. Say: "Exact schedules are formatted in code. AI is useful for judgment, while deterministic code keeps schedule facts precise. The 8 p.m. server job prepares these drafts without an open browser."
4. Show the exact text/destination, Edit, Reject and batch approval. A real post is optional: weather already demonstrates a non-AI external tool. If you choose to post to the intended test group, review it and click Approve & send selected, then show actual provider status. Do not claim a draft or HTTP acknowledgement proves every instructor read the message.

Be explicit that GroupMe posts are group messages, not private instructor DMs. Private in-app schedules require sign-in.

### 5:40-6:35 - Alex: E3 stale proposal

1. Demo -> FareHarbor -> Change / cancel booking. Select the staged E3 booking and change its client list from one student to two, for example `Demo E3, 20, Intermediate` and `Second E3, 21, Intermediate`. Send change.
2. Demo & diagnostics -> Execution history -> Inspect the earlier E3 run. Show stale/Refresh required and that approval is unavailable. The server also rejects a stale approval request.
3. Show the fresh review preparing for the changed version.
4. Say: "The owner must approve the current booking, not an obsolete recommendation. Changed source data also invalidates outbound drafts."

If time is short, skip the extra live E3 and use the stored case evidence during defense. Preserve time for the required numerical comparison.

### 6:35-8:15 - Aidan: measured model choice and efficiency

Open docs/MODEL_COMPARISON.md. Show all eight case outcomes and the per-case table. Use N1 as the spoken like-for-like example:

| Model | Application cases passed | N1 AI + tool time | N1 estimated token cost |
| --- | --- | --- | --- |
| Haiku 5.5 | 8/8 | 12.03 s | $0.001346 |
| Sonnet 5.5 | 8/8 | 7.84 s | $0.019642 |

Say: "Both passed our eight application cases. Haiku is the default because it was much cheaper in this sample while passing the checks. Sonnet was faster in this small run, but the sample does not establish a stable speed ranking."

The full suites used seven AI invocations each: N3 includes a refinement, while E1/E2 test fixed guardrails without AI. Suite token estimates were $0.010479 for Haiku and $0.142928 for Sonnet, about 13.6 times apart. The N1 ratio differs from the suite ratio; do not mix them. Case pass counts are application checks, not a claim of statistical model accuracy.

Then give the genuine human measurement: "For the same N1 task, manual preparation took [actual measured seconds], compared with 12.03 seconds for the Haiku forecast-and-AI execution. Both exclude approval and waiting for instructor acceptance."

State what cost means: "These are provider-token estimates, including reported thinking/output tokens, excluding hosting and human review. Manual work uses no AI tokens; its labor time is reported separately. If we calculate labor dollars, we state the actual or explicitly assumed hourly rate."

Do not fill in the human time until someone actually measures it.

### 8:15-9:10 - Alex: limits and next improvements

Say: "Forecasts are regional model data, not observations of the teaching spot. Missing sources stay unavailable, with no invented values. Instructor preferences do not establish qualifications, and name-only customer history needs confirmation. Invalid AI proposals are blocked. GroupMe timeouts are marked uncertain and are not blindly resent. Public test accounts and simulated FareHarbor are appropriate for this grading demo; production would need private accounts, real booking integration and operational monitoring."

Next improvements: real FareHarbor access, verified instructor expertise/customer IDs, and a separately tested DM integration if individual messaging is needed. Do not describe these as already implemented.

### 9:10-10:00 - Both: evidence and handoff

Show HANDOFF and the public repository. Say: "The grader can reproduce five normal and three edge cases here. All required features map to those cases, and Practice keeps rehearsals out of the presentation schedule. We also have 29 automated regression checks and live backend verification."

Aidan: summarize the scheduling judgment. Alex: summarize the checkpoint/failure behavior. Finish before ten minutes and be ready for an unrehearsed case.

## The manual baseline: measure this before presenting

Use the same N1 lesson, candidate facts and forecast evidence. Start a timer when the person begins checking student needs, candidate availability/preferences/workload and forecast information. Have them select an instructor and alternative and write a short justification plus preparation adjustment. Stop when the recommendation/brief is ready for owner review. Do not use the AI's finished prose, and do not include unrelated waiting, owner approval or instructor acceptance. Record who performed it, timestamp, exact inputs, seconds and any error.

Record the result here or in a separate evidence file before submission. Current status: **not yet measured**. If it is unmeasured at presentation time, say so; the model comparison alone does not fully answer the efficiency question.

## Six-minute defense: both partners must know these answers

- **Why AI instead of rules?** Availability, conflicts, merging and ratios are fixed rules. Choosing between eligible candidates with competing student-fit, continuity and workload advantages is judgment; the readiness brief connects student needs with evidence. A fixed ranking would not adapt to scoped owner guidance in the same way.
- **Why not a normal Claude chat?** The reasoning model can be similar. This app supplies authoritative shared data, secure tools, saved state, background preparation, revalidation, human approval and an audit trail, so staff do not rebuild prompts and manually transfer results each time.
- **What is the strongest reasoning step?** Read this run's actual recommendation versus its strongest eligible alternative, then explain one measured forecast value and the preparation adjustment for these students. Avoid generic claims that AI "optimizes everything."
- **What if the forecast tool fails?** Each source reports availability. The agent does not invent weather and asks for relevant manager checks. The failed or partial lookup is visible in the evidence.
- **What would removing the Skill break?** The recurring domain instructions, tradeoff criteria, readiness output guidance and boundaries would no longer be supplied consistently. Hard server rules would still block invalid assignments; do not claim those rules are implemented by the Skill alone.
- **What is remembered?** Earlier turns and previous proposal in a run; separately saved owner policies across sessions. The owner can inspect/archive saved preferences. Saving identical content is idempotent.
- **What happens after rejection?** No assignment or external post from that rejected proposal. A human may explicitly request a fresh review. Approval and instructor acceptance remain separate.
- **How is stale data handled?** Lesson-version checks and current eligibility validation block obsolete assignment approvals; source-bound drafts are rechecked before being claimed for sending. Forecast evidence has a three-hour approval-freshness deadline.
- **What was hardest?** Booking/session changes during review, duplicate events, and invalid structured AI output. Point to E2/E3, the response schema, regression tests and retained diagnostic evaluation artifacts. Never claim every failure is impossible.
- **How are costs/access controlled?** Authenticated server gateway, role checks, RLS-protected tables, server-side private credentials, global 8/minute and 100/day AI limits, and GroupMe 3/minute/10/day limits. These are bounded public demo accounts, not production security.
- **Did you test that?** State the actual test/evidence. If not tested, say so and explain a specific verification step rather than guessing.

## Backups, bonus and final submission

Keep N2 (two instructors), E1 (incomplete/hostile notes) and E2 (duplicate event) ready for defense. You do not need to run all eight live; the grader will follow HANDOFF on the public link. Keep a recording of a real successful live run as the network backup.

The optional +1 efficiency-change bonus requires actual before/after time or cost evidence for a change. The earlier partial diagnostic runs document failures and fixes; they are not a complete comparable efficiency benchmark. Do not claim a numerical speed/cost improvement from those partial files. The base demo already totals eight points without the bonus.

For Canvas, submit the working public app URL, public repository including the Skill folder, and HANDOFF with exact inputs/steps/expected results for N1-N5/E1-E3. Verify both teammates are collaborators and visible contributors. Both partners should be able to present and defend the entire app, including a case not rehearsed.
