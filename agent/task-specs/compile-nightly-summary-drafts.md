# T9: Compile Nightly Summary Drafts

- **Responsible:** Fixed server rules.
- **Inputs:** Next-day accepted lessons and active roster.
- **Rules and boundaries:** At or after 8 p.m. America/Los_Angeles, prepare next-day drafts idempotently and refresh them if source schedules change. Include only accepted lessons; list empty schedules and flag unconfirmed coverage. Split long GroupMe summaries. Manual preparation is also available.
- **Implementation:** Supabase Cron, source-bound digest records and summaries.ts.
- **Output:** Reviewable next-day summary drafts; no automatic external delivery.

See [the implemented workflow](../workflow-of-tasks.md) and the [grading handoff](../../HANDOFF.md).
