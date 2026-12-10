# T7: Request Instructor Acceptance

- **Responsible:** Server after owner action.
- **Inputs:** Owner-approved instructor/position selections.
- **Rules and boundaries:** Create pending in-app assignments. Deadline is 24 hours before lesson start; if already late, two hours from assignment capped at start. Decline/expiry reopens coverage. The original four-hour response/two-auto-reassignment design is superseded.
- **Implementation:** Authenticated scheduling operations; server scheduler.
- **Output:** Pending request plus internal notification; optional external draft remains unposted until approved.

See [the implemented workflow](../workflow-of-tasks.md) and the [grading handoff](../../HANDOFF.md).
