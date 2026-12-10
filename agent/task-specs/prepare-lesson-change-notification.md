# T4: Prepare Lesson Change Notification

- **Responsible:** Server plus owner.
- **Inputs:** An assignment or booking change.
- **Rules and boundaries:** Record internal notifications. Approved AI staffing also generates a GroupMe draft. The owner can compose further team updates. Never send a GroupMe post before an explicit preview/edit/approve checkpoint.
- **Implementation:** In-app notifications and ccss_messages; GroupMe bot HTTP adapter.
- **Output:** A notification record or reviewed external message with provider status. Unknown sends are not retried automatically.

See [the implemented workflow](../workflow-of-tasks.md) and the [grading handoff](../../HANDOFF.md).
