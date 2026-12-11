# T6: Recommend Instructors

- **Responsible:** AI with fixed eligibility validation.
- **Inputs:** Eligible candidate facts, open slots, current manager turns and saved approved memory.
- **Rules and boundaries:** Load the Skill on every invocation. Retrieve beach-specific regional marine and weather context for the lesson window, reporting outages honestly. Judge student fit, continuity and workload tradeoffs among eligible candidates. Prepare student-specific focus, forecast implications, preparation suggestions and manager checks; compare a credible alternative. Return schema-constrained JSON and concise evidence. Regional forecasts never authorize beach safety decisions; preferences never establish qualifications. Do not infer qualifications, decide beach safety, send messages or assign.
- **Implementation:** Anthropic Messages API; Open-Meteo read-only tool; skills/recommend-instructors/SKILL.md.
- **Output:** A persisted proposal with Skill hash, model, tool status, token/cost estimates, timing and memory evidence.

See [the implemented workflow](../workflow-of-tasks.md) and the [grading handoff](../../HANDOFF.md).
