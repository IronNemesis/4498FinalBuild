# T3: Update Booking and Session

- **Responsible:** Fixed server rules.
- **Inputs:** Validated new, changed or cancelled booking.
- **Rules and boundaries:** Keep private bookings separate. Merge only compatible open-group bookings by type/date/start/duration/location. Recompute summed headcount and ceil(students/5) positions. Apply changes to one component booking; duplicates do not multiply records.
- **Implementation:** applyBookingEvent and versioned Supabase scheduling aggregate.
- **Output:** Updated booking/session, positions, in-app calendar and internal notifications.

See [the implemented workflow](../workflow-of-tasks.md) and the [grading handoff](../../HANDOFF.md).
