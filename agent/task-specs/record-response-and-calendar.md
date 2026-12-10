# T8: Record Response and Update Calendar

- **Responsible:** Authenticated instructor; fixed server checks.
- **Inputs:** An active request belonging to the instructor.
- **Rules and boundaries:** Accept only a current eligible request. Decline records request history and reopens the position. Accepted assignments appear in the shared app calendar. Prior declined/expired candidates are excluded from fresh AI suggestions, though the owner may arrange manually.
- **Implementation:** Awaiting acceptance and in-app calendar, backed by Supabase.
- **Output:** Accepted assignment or declined/reopened coverage; Google Calendar is not connected.

See [the implemented workflow](../workflow-of-tasks.md) and the [grading handoff](../../HANDOFF.md).
