# Central Coast Surf School — Final Build

BUS 4498 grading demo by Aidan Jones and Alex Domioni. A shared scheduling app with a server-side AI staffing agent, explicit approvals, persistent memory, and observable external tool calls.

- App: https://ironnemesis.github.io/4498FinalBuild/
- Grading instructions: [HANDOFF.md](HANDOFF.md)
- Workflow: [agent/workflow-of-tasks.md](agent/workflow-of-tasks.md)
- Runtime Skill: [agent/skills/recommend-instructors/SKILL.md](agent/skills/recommend-instructors/SKILL.md)
- Messaging setup: [docs/GROUPME_SETUP.md](docs/GROUPME_SETUP.md)
- Model results: [docs/MODEL_COMPARISON.md](docs/MODEL_COMPARISON.md)
- Demo preparation: [docs/PRESENTATION.md](docs/PRESENTATION.md)

## What is real and what is simulated

| Capability | Status |
|---|---|
| Shared database, role checks and authentication | Live Supabase |
| AI recommendation with concise factual justification | Live Anthropic API; Haiku 5.5 default, Sonnet 5.5 comparison |
| Beach-specific marine and weather lookup | Live Open-Meteo APIs for the full lesson window; sources, units and unavailable fields recorded |
| Lesson readiness | AI links student ages/skills and forecast evidence to concrete preparation adjustments, with manager checks |
| Automatic preparation | Persistent queue, atomic claims and bounded retries; normal UI is a review inbox |
| Skill loading | The exact Skill Builder output is supplied on every recommendation invocation; SHA-256 recorded |
| In-run context and saved preferences | Persisted on the server; retrieved on refinement and later sessions |
| Assignment approval and instructor acceptance | Separate real application actions |
| GroupMe | Connected server adapter; every post requires review |
| FareHarbor intake and updates | Synthetic API events in Demo; no real FareHarbor connection and no booking-email ingestion |
| Notifications | In-app records; these do not claim email delivery |
| Calendar | Shared in-app calendar; Google Calendar is not connected |
| Deadline checks and 8 p.m. summary drafting | Server scheduler, independent of open browsers; summaries wait for approval |

The marine/weather forecast is regional planning context, never a beach safety assessment or a staffing eligibility rule. Open-Meteo attribution: https://open-meteo.com/ (CC BY 4.0). The free endpoint is used for this non-commercial course demo.

## Run locally

```sh
npm ci
cp .env.example .env.local
# Fill in the project's public URL and publishable key.
npm run dev
```

All grading accounts use `surf1234`, e.g. `justin@centralcoastsurf.test` (owner) and `maya@centralcoastsurf.test` (instructor). These are synthetic accounts with deliberately limited demo data, not production credentials. Each browser tab keeps its own session.

```sh
npm run build
npm run lint
TZ=UTC npm test
npx --yes --package deno deno check supabase/functions/scheduling-api/index.ts
```

## Structure and operating rules

- `supabase/functions/_shared/domain/`: one shared set of deterministic rules and scheduling operations. Browser modules re-export these pure rules.
- `supabase/functions/scheduling-api/`: authenticates Supabase bearer tokens, checks roles and ownership, validates AI proposals, persists state with optimistic concurrency, and coordinates tools.
- `agent/skills/`: course Skill Builder output, filled builder inputs and provenance. `node scripts/build-skill.mjs` reproduces it when the supplied course HTML is present locally; the HTML is not published.
- `src/pages/owner/Agent.tsx`: proposals, approvals, memory, message review, run history, daily message batch review, and isolated grading fixtures under Demo & diagnostics.
- `supabase/migrations/`: reproducible application schema. The live project has already been provisioned; do not reapply the baseline to it.
- `scripts/benchmark-live.mjs`: additive live application evaluation; never resets data or sends GroupMe messages. It does use paid model calls.

The 1:5 staffing ratio, availability, active-account status and schedule conflicts are hard rules. Daily maximum lessons is a soft instructor preference. Acceptance remains 24 hours before lesson start; late assignments get two hours, capped at lesson start. All school times use America/Los_Angeles. Compatible open-group bookings share a session; private bookings remain separate.

## Backend and secrets

The database stores a versioned scheduling aggregate plus separate run, memory, message audit, job and usage records. Browser clients cannot read or mutate these tables directly: RLS is enabled and anonymous/authenticated table grants are revoked. Only the authenticated server gateway can access them. A compare-and-swap update rejects stale schedule writes.

The gateway performs its own `auth.getUser` validation, so platform legacy JWT verification is disabled intentionally. This does not make scheduling operations anonymous. Only invitation resolution/activation accepts a high-entropy, expiring token, and the scheduler uses a separate secret.

Private credentials live in encrypted Supabase Vault under `CCSS_ANTHROPIC_API_KEY`, optional `CCSS_GROUPME_BOT_ID`, and `CCSS_CRON_SECRET`. The server also supports equivalent Edge Function environment secrets. The public publishable Supabase key is safe for browser use; the service-role and AI keys never appear in the frontend. Local `API Keys/` and `.env*` files are ignored.

The GroupMe bot posts to its configured group, not a private instructor inbox. Keep demo messages free of customer contacts. A provider timeout is recorded as unknown and cannot be resent automatically. Check the group before drafting a replacement. The AI is limited to 8 invocations/minute and 100/day across the demo. GroupMe posting is limited to 3/minute and 10/day, enforced atomically before delivery.

## Deployment

GitHub Pages builds the React app on a push to `main`. GitHub repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` contain only public configuration. Deploy the server with the Supabase connector or the authenticated CLI:

```sh
supabase functions deploy scheduling-api --project-ref teebvkswkdbjzihfivjr --use-api
```

`supabase/config.toml` preserves gateway authentication mode. The deployed handler explicitly validates requests. For another project, provision the schema, create synthetic users through Supabase Auth, store private credentials in Vault/Secrets, and update the frontend's public configuration. `supabase/scheduler.sql` documents the already-enabled minute checks; change its project URL for another environment.

## Demo limits

The app is designed for grading, not real customer operations. The public owner test login permits synthetic scheduling actions and bounded model calls. Presentation, Practice and evaluation use separate scheduling aggregates. Previous rehearsal preserves the earlier dataset read only. Production needs private accounts, stronger abuse controls, verified customer IDs, scoped staff access, normalized booking data, real FareHarbor integration and operational monitoring. Name-only repeat-customer matches are labeled unverified. Owner cancellation/rescheduling in the app affects the simulated booking only.
