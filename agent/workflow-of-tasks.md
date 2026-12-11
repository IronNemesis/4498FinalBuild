# Lesson Scheduling Agent — implemented final-build workflow

Final implementation: https://github.com/IronNemesis/4498FinalBuild

This supersedes the original email/Google Sheets design. The source of truth is Supabase; the main interface is the existing Central Coast Surf School web app.

## Booking and staffing run

1. **T1 — Receive booking API event (simulated).** An owner uses Demo → FareHarbor or loads an isolated grading fixture. Production would authenticate FareHarbor API/webhook events; the demo never reads a real booking inbox.
2. **T2 — Validate details (fixed rules).** Missing or invalid fields are held for correction. Incoming customer notes are untrusted data. There is no email fallback during an API outage.
3. **T3 — Update booking/session (fixed rules).** Private bookings remain separate. Compatible open groups share a session by type, date, start, duration and location. The ratio is one instructor per five students, rounded up. Duplicate identical events have no extra effect. Cancellation/rescheduling affects the individual booking before aggregate staffing is recalculated.
4. **T5 — Retrieve facts (server).** Read availability, active status, call-outs, assignments, preferences, workload, customer-history evidence, saved memory and earlier turns. Exclude unavailable or conflicting instructors. Daily maximum is a preference.
5. **T6 — Recommend (AI).** Load `skills/recommend-instructors/SKILL.md` every invocation, call the read-only beach-specific Open-Meteo marine and weather tools for the whole lesson window, and ask the model to judge among eligible candidates. Return schema-constrained recommendations, a credible alternative, concise evidence and tradeoffs, plus a readiness brief connecting ages/skills with forecast-based preparation and manager checks. Record Skill hash, model, tokens, estimated cost, duration and tool status. Unknown marine conditions do not block staffing or produce weather assumptions.
6. **H2/T7 — Manager review.** The owner sees the recommendations and evidence, may edit instructor selections, approve or reject. Approval rechecks lesson version and every hard rule. It creates pending in-app requests and a GroupMe message draft; it never marks an instructor accepted.
7. **T8 — Instructor response.** Instructors accept or decline through their authenticated app account. Accepted requests update the shared in-app calendar. Deadlines retain the prototype's rule: 24h before start, or two hours for late assignment, never beyond start. Declined or expired requests reopen for coverage. A persistent server queue automatically prepares fresh coverage proposals; the owner may also staff manually; the old four-hour/two-reassignment automation is not retained.
8. **T4 — Notification.** In-app notifications record changes. The owner can approve assignment plus the exact previewed GroupMe notification in one action, or leave it as a draft for later review. Daily drafts support batch review and optional editing. Provider outcomes are audited; unknown outcomes are held for manual checking, never blindly retried.

## Nightly run

- A server job checks deadlines each minute even when browsers are closed.
- At or after 8 p.m. America/Los_Angeles, idempotent jobs prepare next-day summary drafts for active instructors, including those with no confirmed lessons and a manager flag for unconfirmed coverage.
- Changed source schedules invalidate old drafts; unchanged preparation reuses the current digest.
- **T9** compiles factual summaries using fixed rules. **T10** waits for owner review before GroupMe delivery. The original automatic-email behavior is intentionally replaced.

## Memory and checkpoints

- Within a run: refinement retrieves previous turns and the prior proposal.
- Across sessions: an owner explicitly saves a preference; later runs retrieve it. The owner can inspect/delete preferences.
- Missing data, stale proposals, invalid model output, permission failures and exhausted budgets stop the affected action without a fabricated success.
- New or cancelled bookings are never changed in the real FareHarbor account by this demo.

## Preparation and workspace isolation

Booking/coverage changes queue one preparation job per workspace, lesson and version. Atomic claims and bounded retries support browser-independent processing. Presentation contains a small operating schedule; Practice contains grading fixtures; evaluation suites have separate schedules; Previous rehearsal is preserved read only. The owner’s normal workflow is a review inbox, with optional editing and diagnostics separated.
