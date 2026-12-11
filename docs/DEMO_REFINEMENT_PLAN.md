# December 11 redesign status

The review inbox, automatic preparation queue, beach-specific weather/marine lookups, structured student-specific lesson briefs, explicit forecast-to-preparation adjustments, optional reviewed assignment-and-notification, message batch approval, stale-source protection and separate Presentation/Practice workspaces have been implemented. Earlier rehearsal records are preserved read only. See HANDOFF.md for the current interface and grading steps.

Remaining human presentation preparation: measure a real manual baseline, rehearse with both partners, obtain an outside-team handoff test and record a genuine backup. Real FareHarbor intake and private GroupMe DMs remain future integrations. No new outbound messages were sent during the redesign verification.

The design rationale and original findings follow as historical context.


## Verified state and targeted repairs

At review, the shared dataset contained 83 lessons: 32 seed records and 51 synthetic FareHarbor API records accumulated during testing. Upcoming coverage included 40 uncovered lessons and seven deliberately incomplete lessons. Six of those seven were repeated E1 exercises; one was an old seed placeholder. These were synthetic test records, not failed real FareHarbor imports. No real booking feed is connected.

Repairs: readable lesson choices show date/time, lesson type, student/headcount, clean location and practice case. Deliberate missing-field exercises appear separately from normal dashboard problems. New seeds no longer create an incomplete placeholder. Reopening an unfinished case reuses it. Memory saves deduplicate normalized text; five identical historical rows were archived, leaving one active preference. Existing lessons and delivery evidence were preserved; no reset or outbound message was performed during this review.

## Design rationale implemented in the redesign

1. Booking arrival/change/callout automatically creates or refreshes a staffing proposal. Code validates required fields, ratios, availability and conflicts; AI weighs eligible instructors' fit, continuity and workload preferences. Revalidate before approval.
2. The main scheduling tab becomes a Needs review inbox. Each card contains the lesson, recommended instructor(s), reasons and notification preview/destination. Approve, Edit and Reject are the main controls. Optional guidance appears only when editing. Keep the human checkpoint and separate instructor acceptance.
3. Put model choice, Skill hashes, grading cases, detailed tool traces and benchmark controls in a Demo & diagnostics area. Keep saved policy memory separate from conversation history.
4. Draft next-day summaries automatically, then offer one batch review/approval. Render exact schedule facts in code; AI need not rewrite them. If a lesson changes after preparation, refresh/invalidate the affected draft before posting. Routine preparation should not require text entry.
5. For today's demo, use a single GroupMe team group plus private authenticated in-app schedules. The current bot posts to its group; DMs are not implemented. A future DM channel needs a dedicated user-account integration and instructor user-ID mapping. Email/Google Calendar setup adds little to today's core demonstration.
6. Keep grading fixtures in a separate rehearsal workspace so tests do not inflate the operational backlog. Before a deliberate reset, export the current evidence. A reset can remove saved runs/preferences; a fresh dataset should contain only a few intentional uncovered lessons, with E1 created on demand.

The current implementation is an AI-assisted workbench. Its advantage over an ordinary chat is shared authoritative state, secure tools, repeatable domain rules, persisted runs/preferences, scheduled preparation, approval enforcement and audited actions. Model intelligence alone is not the differentiator. Preformatted summaries are deterministic output; their value comes from orchestrating accurate data and reviewed delivery.

## Presentation priority

| Case | What it proves | Priority |
| --- | --- | --- |
| N1 | AI tradeoffs, recurring Skill, real marine lookup, owner approval, instructor acceptance | Main story |
| N3 | A refinement retains earlier turns in the same run | Pair with N1 |
| N4 | A saved preference survives sign-out and is retrieved in a new run | Essential |
| N5 | Confirmed-only next-day summaries and reviewed external delivery | Essential |
| E3 | Changing a booking makes an old proposal unapprovable | Best live edge case |
| N2 | Two compatible group bookings merge; six students require two distinct instructors | Short optional demonstration |
| E1 | Incomplete input stays blocked; hostile customer notes are data | Backup / quick example |
| E2 | Duplicate event does not duplicate booking/session/notification | Backup evidence |

Recommended ten-minute sequence: explain problem and boundaries; N1 with N3 refinement; N4 across sessions; N5 preview/approval; E3 stale proposal; measured model results and limitations. All eight remain available for graders. A provider acknowledgement is not a read receipt. Do not promise all rubric points based solely on passing fixtures.

## Decisions and remaining preparation

- Agree whether a single approval authorizes assignment plus the previewed GroupMe notification, or whether messaging remains separately approved. Recommended next design: one clearly scoped combined review, followed by instructor acceptance.
- Choose a clean presentation dataset and rehearsal/reset time; preserve evidence first. No automatic reset is part of these repairs.
- Confirm the intended GroupMe demo group and use group posting for today. Private DMs and real FareHarbor intake remain future integrations.
- Measure a real manual scheduling baseline; existing model timing/cost results do not supply a human baseline. Rehearse once on the public URL, record a backup and ensure both teammates can explain their substantive contributions.
- Keep preparation automatic and require review for external posts and staffing decisions. Decide any additional delegated authority explicitly before implementing it.

References: [GroupMe bots](https://dev.groupme.com/tutorials/bots), [GroupMe community integration examples](https://groupme-js.github.io/GroupMeCommunityDocs/examples/). Existing grading instructions are in HANDOFF.md; measured comparisons are in docs/MODEL_COMPARISON.md.
