# T5: Retrieve Instructor Facts

- **Responsible:** Server.
- **Inputs:** Session and instructor roster.
- **Rules and boundaries:** Read availability, preferences, active status, call-outs, conflicts, daily/30-day workload, request history and customer-history evidence. Maximum daily lessons remains a preference; never a hard cap.
- **Implementation:** Shared domain rules and Supabase state.
- **Output:** Eligible candidate facts; name-only customer matches are explicitly unverified.

See [the implemented workflow](../workflow-of-tasks.md) and the [grading handoff](../../HANDOFF.md).
