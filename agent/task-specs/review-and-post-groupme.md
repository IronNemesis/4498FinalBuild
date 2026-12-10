# T10: Review and Post GroupMe Update

- **Responsible:** Owner approval, server delivery.
- **Inputs:** A message draft and configured GroupMe bot.
- **Rules and boundaries:** Show exact text and group destination; allow editing or rejection. Atomically claim the draft before sending. A missing bot is a setup error, not a successful delivery. Timeouts become unknown and require manual checking.
- **Implementation:** Messages → Approve & send to GroupMe; server-only bot credential.
- **Output:** Provider acceptance/status or visible failed/unknown record, retained across schedule reset.

See [the implemented workflow](../workflow-of-tasks.md) and the [grading handoff](../../HANDOFF.md).
