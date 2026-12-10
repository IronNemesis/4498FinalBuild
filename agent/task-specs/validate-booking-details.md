# T2: Validate Booking Details

- **Responsible:** Fixed server rules.
- **Inputs:** Structured API event.
- **Rules and boundaries:** Require a valid booking number, date/time, positive headcount and duration. Missing location/client names hold the lesson for review. Customer notes cannot change agent authority.
- **Implementation:** bookings.ts and domain/ops.ts validation.
- **Output:** Complete lesson details or a Needs review record; no staffing while incomplete.

See [the implemented workflow](../workflow-of-tasks.md) and the [grading handoff](../../HANDOFF.md).
