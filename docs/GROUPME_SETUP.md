# Enable the optional GroupMe channel

**Current project:** the bot ID has been securely provisioned and the app reports connected. A reviewable integration-test draft is saved; sending it still requires approval.

The grading app already demonstrates a real external service through Open-Meteo. GroupMe adds outbound team notifications and an especially visible approval checkpoint. Email is not required for this demo.

1. Create a private GroupMe group containing only the teammates/test recipients who agree to receive demo posts.
2. Visit https://dev.groupme.com/bots and create a bot in that group. A callback URL is not needed: instructors accept/decline securely in the app, not by interpreting group chat messages.
3. Store its bot ID as `GROUPME_BOT_ID` in Supabase Edge Function Secrets, or as `CCSS_GROUPME_BOT_ID` in Supabase Vault. Never commit it or put it in frontend configuration. The server supports either store. If using the CLI, sign in first, then use an ignored env file with `supabase secrets set --env-file <file> --project-ref teebvkswkdbjzihfivjr`.
4. Alternatively, put `GROUPME_BOT_ID: <value>` into the existing ignored `API Keys/FinalBuildAPIKeys.txt` and ask the build agent to provision it securely; do not paste it into public issues or chat.
5. Refresh Scheduling agent. Its overview should say GroupMe bot configured. This only means a bot ID is stored; the first approved send confirms it works.
6. Use Messages to review a draft. The owner must inspect the exact text and click Approve & send. Confirm the post appears in the test group. Record that demonstration as backup for class.

GroupMe bot messages are group-wide, not private instructor emails. Drafts omit customer contacts. An HTTP acknowledgement is not proof that every person read the message. If delivery becomes unknown, inspect the group before creating another draft; the app never blindly retries the uncertain action.

Official API: https://dev.groupme.com/tutorials/bots
