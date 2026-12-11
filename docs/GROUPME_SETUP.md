# Enable the optional GroupMe channel

**Current project (December 11):** the bot ID is provisioned. The delivery audit records two staffing posts accepted by GroupMe (HTTP 202), at 10:08 and 10:10 a.m. Pacific. This verifies provider acceptance, not that each recipient read them. Sending another draft still requires owner approval. The nightly job prepares drafts; automatic daily posting and instructor DMs are not implemented.

The grading app already demonstrates a real external service through Open-Meteo. GroupMe adds outbound team notifications and an especially visible approval checkpoint. Email is not required for this demo.

1. Create a private GroupMe group containing only the teammates/test recipients who agree to receive demo posts.
2. Visit https://dev.groupme.com/bots and create a bot in that group. A callback URL is not needed: instructors accept/decline securely in the app, not by interpreting group chat messages.
3. Store its bot ID as `GROUPME_BOT_ID` in Supabase Edge Function Secrets, or as `CCSS_GROUPME_BOT_ID` in Supabase Vault. Never commit it or put it in frontend configuration. The server supports either store. If using the CLI, sign in first, then use an ignored env file with `supabase secrets set --env-file <file> --project-ref teebvkswkdbjzihfivjr`.
4. Alternatively, put `GROUPME_BOT_ID: <value>` into the existing ignored `API Keys/FinalBuildAPIKeys.txt` and ask the build agent to provision it securely; do not paste it into public issues or chat.
5. Refresh Scheduling agent. Its overview should say GroupMe connected.
6. Use Daily messages to review drafts. The owner inspects the exact text, selects up to three and clicks Approve & send selected. Review inbox also offers an explicit checkbox for approving assignment plus the displayed notification in one action. Confirm the post appears in the test group. Record that demonstration as backup for class.

GroupMe bot messages are group-wide, not private instructor emails. Drafts omit customer contacts. An HTTP acknowledgement is not proof that every person read the message. If delivery becomes unknown, inspect the group before creating another draft; the app never blindly retries the uncertain action.

Official API: https://dev.groupme.com/tutorials/bots

For the presentation, use one team group for a concise digest and link instructors to their authenticated in-app schedules. A standard group bot does not privately DM individual instructors. DMs would require a separate user-account integration, a dedicated account token and instructor-to-GroupMe-user-ID mapping, followed by live testing. Do not interpret the bot's `dm_notification` option as arbitrary DM delivery. See https://groupme-js.github.io/GroupMeCommunityDocs/examples/.

Source-bound drafts cannot be posted after their lessons/confirmations change. Refresh the digest or recommendation first. Group posting is live; private DMs remain a separate future user-account integration. The redesign verifies stale-draft blocking through a read-only validation endpoint and never attempts a new external send.
