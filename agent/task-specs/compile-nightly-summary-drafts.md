# T9: Compile Nightly Summary Drafts

- **Responsible:** Fixed server rules.
- **Inputs:** Next-day accepted lessons and active roster.
- **Rules and boundaries:** At or after 8 p.m. America/Los_Angeles, prepare drafts once per school date. Include only accepted lessons; list empty schedules and flag unconfirmed coverage. Split long GroupMe summaries. Manual preparation is also available.
- **Implementation:** Supabase Cron, persistent job IDs and summaries.ts.
- **Output:** Reviewable next-day summary drafts; no automatic external delivery.

See [the implemented workflow](../workflow-of-tasks.md) and the [grading handoff](../../HANDOFF.md).
