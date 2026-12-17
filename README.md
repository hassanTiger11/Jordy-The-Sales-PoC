# Jordy · Sales Development Agent (PoC Link: https://jordythehumainagent.netlify.app/)

A full-stack npm application built from `Project.md`. Jordy takes a sales professional from an ideal customer profile to ranked prospects, a company research brief, reviewed outreach, and an approved meeting invitation.

## Start locally

Requires Node.js 22.12+ (Node 24 recommended) and npm.

```sh
npm install
npm run dev
```

Open **http://localhost:5173**. Both the Vite frontend and Express API start with one command. Use `localhost` consistently; Google redirect URIs and the write-request origin check use this hostname.

No credentials are needed for the demo. Select **Explore the demo** on the introduction page. The sample companies, people, and opportunities are fictional. Emails and calendar events are simulated. Each browser gets a separate signed-cookie workspace, which expires after inactivity or resets when the API restarts. Connections includes a demo reset action.

## Share a free public demo

**For Netlify:** use `npm run build:demo` and publish `dist`. The included `netlify.toml` configures this explicitly. This version runs the sample workflow in the browser without an API server. See [the Netlify deployment guide](docs/DEPLOY-NETLIFY.md) for Git-based deploys and folder uploads.

Use the included `render.yaml` Blueprint to deploy the complete simulated app on Render's Free plan. No provider accounts or API keys are needed. Follow [the Render deployment guide](docs/DEPLOY-RENDER.md) to connect your GitHub repository and obtain a shareable HTTPS URL. This hosted demo requires the explicit `ALLOW_PUBLIC_DEMO=true` setting and a generated cookie secret; normal live-mode requirements remain in place.

## Included journey

1. **Introduction** explains the product and shows a sample pipeline.
2. **Sign in / sign up** uses Clerk’s prebuilt components when live mode is configured. The demo clearly identifies that it creates no account.
3. **Company profile** captures your offer, exact Apollo industries, headquarters locations, employee ranges, buyer titles and seniorities, relevance keywords, language, tone, timezone, and preferred meeting duration.
4. **Matching leads** searches Apollo, groups people into companies, explains profile fit, supports per-search filters and pagination, saves leads, and exports CSV.
5. **Research briefs** combine Apollo facts with official company/vendor web sources. Reports distinguish verified opportunities from items needing verification and include a four-stage approach to outreach. Briefs can be downloaded as Markdown.
6. **Communications** provides editable AI drafts, save-to-Gmail, explicit review and approval, sent messages, and a manual sync of recent Gmail sent mail.
7. **Calendar** shows workspace events, syncs upcoming Google Calendar events, converts times using the profile timezone, checks conflicts, and sends approved invitations.

## Live configuration

Copy `.env.example` to `.env.local`, fill the required values locally, then restart. Never put server secrets in a `VITE_` variable or commit environment files.

| Variable                                   | Purpose                                                                                  |
| ------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `DEMO_MODE=false`                          | Enables authenticated, persistent live workspaces                                        |
| `VITE_CLERK_PUBLISHABLE_KEY`               | Public frontend key from your Clerk application                                          |
| `CLERK_SECRET_KEY`                         | Server key from the **same** Clerk application                                           |
| `MONGODB_URI`                              | MongoDB Atlas or local MongoDB connection string                                         |
| `COOKIE_SECRET`                            | At least 32 random characters for signed cookies                                         |
| `TOKEN_ENCRYPTION_KEY`                     | 64 hexadecimal characters for AES-256-GCM token encryption                               |
| `APOLLO_API_KEY`                           | Apollo key with People API Search and People Enrichment access                           |
| `OPENAI_API_KEY`                           | OpenAI API project key                                                                   |
| `OPENAI_MODEL`                             | Model supporting Responses, structured outputs, and `web_search`; default `gpt-4.1-mini` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google Cloud OAuth web client credentials                                                |
| `GOOGLE_REDIRECT_URI`                      | `http://localhost:5173/api/google/callback` in development                               |
| `APP_URL`                                  | `http://localhost:5173` in development                                                   |

Generate each of the two local secrets separately:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Live mode refuses to start without Clerk keys, MongoDB, a stable cookie secret, and the encryption key. Apollo, OpenAI, and Google can be configured independently; missing credentials produce a clear action-specific error. There is no silent fallback to fictional data in live mode.

### Clerk

The authorized setup ran `npx -y clerk@latest init --framework react --pm npm`. It installed `@clerk/react` and Clerk’s agent skills. React’s Vite integration requires actual application keys; the CLI did not create an accountless application or provide temporary keys.

Create or choose your application in the [Clerk Dashboard](https://dashboard.clerk.com/), configure your sign-in methods there, and copy its development publishable and secret keys into `.env.local`. Alternatively, sign in from your own terminal with `npx -y clerk@latest auth login`, select your application with `npx -y clerk@latest link --app <application_id>`, and pull keys with `npx -y clerk@latest env pull`. The React key must be named `VITE_CLERK_PUBLISHABLE_KEY`.

After restarting in live mode, visit Sign up and create your first account. The profile icon appears once signed in. `npx -y clerk@latest doctor` checks the linked configuration. Its initial run correctly reported that no account, application, or environment keys were linked yet.

### MongoDB

Use a dedicated database and an application user with access to that database. Add your server’s IP to Atlas network access, or provide a local MongoDB URI. Mongoose creates an indexed workspace record for each Clerk user and validates the embedded profile. Records are never looked up using a client-supplied owner ID.

### Apollo

Use an Apollo API key authorized for:

- `POST /api/v1/mixed_people/api_search`
- `POST /api/v1/people/match` for optional contact enrichment

Search uses `organization_industries`, `organization_locations`, `organization_num_employees_ranges`, `person_titles`, and `person_seniorities`. It requests 50 people per page and groups results into companies. Similar buyer titles are included. Keywords affect local fit scoring rather than being applied as a broad people-text filter.

The current search endpoint does **not** return email addresses or phone numbers. **Reveal contact** makes an explicit enrichment request, which may consume Apollo credits. Jordy never guesses a missing email. Apollo permissions, plan eligibility, field completeness, and quotas affect live results; sparse results receive fewer fit points until evidence is available.

### OpenAI

The bounded research workflow makes a domain-filtered `web_search` request and then a structured synthesis request. Search is required, not left optional. Sources are extracted from returned citation annotations, and a purported verified opportunity without a returned source is downgraded to **Needs verification**. A cited AI conclusion still needs human review.

The model receives only the profile, selected company/contact context, and retrieved research. Gmail contents and OAuth tokens are not supplied to it. API requests use `store: false`. Generated reports are cached in the workspace for 24 hours while the company/profile fingerprint matches. Draft generation is a separate user-triggered call. Ranking itself makes no model calls.

### Google Cloud

1. Create a Google Cloud project and enable **Gmail API** and **Google Calendar API**.
2. Configure the OAuth consent screen, and add your account as a test user if the app is in testing.
3. Create an OAuth client of type **Web application**.
4. Add the exact redirect URI `http://localhost:5173/api/google/callback`.
5. Fill the Google credentials in `.env.local`, restart in live mode, and open **Connections → Connect your Google account**.

Scopes requested:

```text
https://www.googleapis.com/auth/gmail.compose
https://www.googleapis.com/auth/gmail.readonly
https://www.googleapis.com/auth/calendar.events
https://www.googleapis.com/auth/calendar.events.freebusy
```

The last scope allows availability checks; events access alone does not authorize the Freebusy endpoint. Google may require verification for public access to sensitive or restricted scopes. Complete the applicable Google review before onboarding external users.

The server binds OAuth state to a signed browser cookie and user ID, checks expiry, encrypts credentials at rest, retains refresh tokens, and refreshes access tokens. Disconnect revokes Google access and removes stored tokens. Calendar booking checks the connected primary calendar; it does not verify the buyer’s availability or create a video link automatically.

## Ranking and cost control

| Evidence                               | Maximum points |
| -------------------------------------- | -------------: |
| Industry matches target                |             25 |
| Headquarters matches target            |             20 |
| Employee count fits preferred range    |             15 |
| A contact matches a buyer title        |             20 |
| Proportion of relevance keywords found |             20 |

Missing evidence earns zero points. The score is an alignment measure, **not a probability of conversion**. A strong match is 80 or higher. Every score includes a visible explanation.

Searches are cached per user/filter/page for 10 minutes, concurrent identical searches and research requests are coalesced, and expensive endpoints are rate limited. Reports run only when requested. Contact enrichment runs only when requested. No background prospecting or autonomous sending runs without a user action.

## Validation

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser suite runs the complete demo journey on desktop and a mobile viewport: landing, research, draft editing, approved send, meeting booking, profile changes, and navigation. Backend tests cover input validation, score evidence, browser isolation, ownership boundaries, approvals, idempotency, conflict rejection, MIME injection, and provider mappings. Provider tests use mocks and do not spend API credits or send messages.

Live Clerk login, MongoDB connectivity, Apollo/OpenAI calls, and Google consent/delivery require your credentials and must be exercised before launch. The included code is a runnable application foundation, not a claim that an unconfigured deployment has passed live-provider verification.

## Production

Deploy to a Node host with MongoDB access. `npm run build` creates the Vite bundle; `npm start` starts Express in production mode and serves `dist/` alongside the API. The server listens on `0.0.0.0` in production. Set `PORT` as required by the host, and provide an HTTPS `APP_URL` and `GOOGLE_REDIRECT_URI`.

`VITE_CLERK_PUBLISHABLE_KEY` is public and must be present **at build time** for live mode. All other keys are runtime secrets. Add production domains to Clerk and Google configuration. Production mode rejects demo mode unless `ALLOW_PUBLIC_DEMO=true` explicitly enables the simulated public demo with a stable cookie secret. Production URLs must use HTTPS. A Dockerfile, Render Blueprint, and CI workflow are included.

Before a public rollout, complete provider verification and real-user acceptance testing, configure backups and monitoring, and establish data retention/deletion and an appropriate operational rate-limit strategy. The process-local rate limiter and caches target a single Node instance; use shared rate limiting before scaling horizontally. Workspace records are intentionally bounded; larger pipelines should move leads, messages, and events into paginated collections.

An email send is reserved durably before the provider call and is never automatically retried. Approval is checked against the exact reviewed recipient, subject, and body. If delivery becomes uncertain, check Gmail Sent before creating a new outreach. Calendar bookings use stable provider IDs and reserve their slot before the provider call; uncertain bookings require checking Google Calendar. Calendar availability can change between the check and event insertion.

## Project structure

```text
src/                 React interface, session bridge, API hooks, downloads
server/              Express routes, Mongoose store, Apollo/OpenAI/Google providers
shared/domain.ts     Shared validation schemas, types, explainable scoring
tests/               API, ranking, provider, and Playwright journey tests
docs/                Architecture, design rationale, hackathon demo guide
Competition_paperwork/ Original reference materials (preserved)
Project.md           Original project specification (preserved)
```

## Integration references

- [Clerk React quickstart](https://clerk.com/docs/react/getting-started/quickstart)
- [Apollo People API Search](https://docs.apollo.io/reference/people-api-search) and [People Enrichment](https://docs.apollo.io/reference/people-enrichment)
- [OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs) and [web search](https://developers.openai.com/api/docs/guides/tools-web-search)
- [Google OAuth web server flow](https://developers.google.com/identity/protocols/oauth2/web-server), [Calendar events](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert), and [Freebusy authorization](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query)
