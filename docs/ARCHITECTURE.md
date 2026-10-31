# Architecture and responsibility boundaries

React and Express share Zod schemas and the deterministic scoring function. TanStack Query owns fetched workspace state; React Hook Form validates the profile wizard. The browser sends a Clerk session token in live mode. Express derives ownership from Clerk, never from the payload.

```mermaid
flowchart LR
  UI[React sales workspace] --> AUTH[Clerk session verification]
  AUTH --> API[Express API and validation]
  API --> DB[(MongoDB / Mongoose)]
  API --> SEARCH[Apollo people search]
  SEARCH --> RANK[Deterministic company fit]
  RANK --> UI
  API --> RESEARCH[OpenAI web research and structured brief]
  RESEARCH --> DB
  API --> REVIEW[Exact-content approval check]
  REVIEW --> GOOGLE[Gmail / Calendar]
```

## Agent workflow

The application uses a bounded workflow rather than giving a model unconstrained access to all tools.

1. The profile supplies explicit search constraints.
2. Apollo finds people; the adapter groups contacts into company leads and preserves missing fields as missing.
3. Local evidence-based scoring orders companies, with no LLM call for ranking.
4. For a selected lead, OpenAI’s hosted search checks public company/vendor sources. A second structured-output call combines those sources and Apollo facts into the report schema.
5. A separate structured-output call drafts an introduction from the selected lead and profile.
6. The user edits and reviews the draft. Express compares the approved content to the persisted draft before reserving and executing delivery.
7. The user supplies an agreed meeting time. The API validates approval, timezone-converted timestamps, local reservations, and Google availability before creating the invitation.

This structure keeps discovery cheap, research selective, external actions deliberate, and failures visible. Website text is explicitly treated as untrusted evidence in model instructions; it never becomes executable application instructions.

## Persistence

A workspace has one immutable owner ID, a version, a validated embedded profile, company leads and reports, messages, meetings, recent activity, and an encrypted Google credential envelope. API responses never contain the credential envelope.

Local mutation serialization prevents overlapping updates in one process. Version comparisons in MongoDB prevent lost updates between processes. External provider calls run outside the mutation callback so optimistic retries never duplicate a send or booking. Credentials are unset explicitly on disconnect.

Demo persistence is an isolated signed-cookie memory store with expiry and a bounded number of workspaces. It is never used as a fallback in live mode. A hosted simulated demo requires explicit `ALLOW_PUBLIC_DEMO=true`, HTTPS, and a stable cookie secret. Production otherwise refuses demo mode, and live-mode identity/storage requirements remain mandatory.

## Operational limits

The application has no durable background scheduler, reply classification, telephony provider, automatic follow-up sequence, video-call provisioning, or CRM synchronization. Calls and autonomous campaigns from the broader competition vision require additional product work. This build implements the explicit email/calendar user journey in `Project.md`.

Current research and Gmail/Calendar operations are synchronous. Add durable jobs and reconciliation workers for long-running unattended work at scale. Add shared rate limiting for multiple instances. The primary calendar availability check is best-effort and cannot prevent an outside calendar client from inserting an event at the same moment.

Production launch requires actual service credentials, provider consent/verification, an HTTPS deployment, and acceptance testing with real accounts. The local automated suite validates the demo and mocked provider boundaries.
