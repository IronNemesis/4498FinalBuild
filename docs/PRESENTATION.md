# December 11 presentation preparation

## Suggested 10-minute run

- **0:00–1:00, Aidan:** identify the user (owner/front desk), today's manual scheduling problem and instructor visibility needs.
- **1:00–2:00, Alex:** separate tasks: fixed validation/ratios/conflicts, AI staffing judgment, manager approval, instructor acceptance, fixed nightly summaries. The agent never determines beach safety or changes real FareHarbor bookings.
- **2:00–6:00, both:** sign in as Justin → Scheduling agent → Grading cases → N1. Run Haiku. Point to real external lookup, Skill hash, eligible choices and evidence. Refine the same run, save a preference, and demonstrate a fresh run retrieving it. Approve; sign in as the chosen instructor in another tab and accept. Show the shared calendar. Preview the generated GroupMe draft; send only after the owner approves and the bot is configured.
- **6:00–7:00:** change a booking after generating a proposal; show stale approval blocked. Show incomplete hostile input held for correction.
- **7:00–9:00:** show measured model/application-case results from `model-evaluation.json` and the generated evaluation summary. Distinguish token-price estimates from provider invoices and active execution from waiting for a human. For the bonus point, show the before/after table in `MODEL_COMPARISON.md` (Sonnet to Haiku default: about 11.8 times cheaper per inference, same 8/8) next to the measured manual baseline. Prefer the same-model agent speed change (low effort and parallel lookups) once its after column is measured: it is a change to the agent itself, not only a model choice.
- **9:00–10:00:** explain limits and next steps; both partners answer a design question.

## Before class

1. Follow HANDOFF on the public URL from another browser/device.
2. Ask another team to follow the eight cases.
3. Record a live-run backup. No fabricated recording or results are supplied by the build.
4. Both teammates must be collaborators and make substantive Git contributions. Aidan's automated initial commit does not establish Alex's contribution.
5. Time one manual instructor-selection case: start with the same lesson/roster, check availability, compare fits/workload, select and write the justification. Record actual seconds. Do not present an unmeasured manual time as a measured baseline.
6. Final Canvas submission is due December 18, 11:59 p.m.: public app link, repository, HANDOFF.md.

## Defense evidence

- AI choice: eligible candidates are filtered in code; the model weighs soft tradeoffs; output schema and server revalidation constrain the result.
- Skill: real course-builder output is loaded each invocation. Its absence would remove the domain workflow and boundaries; server hard rules still protect state.
- Memory: session turns and saved owner preferences live in Supabase, not AGENTS.md/CLAUDE.md or browser-only storage.
- Checkpoint: reject keeps a proposal from assignment; message rejection prevents external posting. Edits are validated again.
- Tool outage: unavailable forecasts are visible; unknown message delivery is not retried automatically.
- Keys: private credentials are encrypted in Supabase Vault; only the public publishable key is in browser configuration.
- Flooding: authenticated role checks plus global 8/minute and 100/day inference caps. Public grading accounts are deliberately not production access control.
- Calendar: real shared app data; Google Calendar is not connected.
