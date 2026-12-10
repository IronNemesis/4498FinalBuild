# T1: Receive FareHarbor API Event

- **Responsible:** Owner via the synthetic API simulator.
- **Inputs:** Structured new/change/cancel event with booking number, school date/time, type, location, students and contact.
- **Rules and boundaries:** Validate the incoming event and hand off to session processing. Production API authentication is a future integration; no booking email is read.
- **Implementation:** Demo → FareHarbor or Scheduling agent → Grading cases; applyBookingEvent on the server.
- **Output:** A validated event, or a visible error with no fabricated import.

See [the implemented workflow](../workflow-of-tasks.md) and the [grading handoff](../../HANDOFF.md).
