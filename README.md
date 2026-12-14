# Helios — Project Management Board

Helios is a connected workspace for project delivery, internal requests, approvals, leave, team communication, and AI-assisted planning. It is built with Next.js 16, React 19, Supabase, and TypeScript.

## Product tour

The screenshots below use fictional data rendered through the repository's local preview harness.

### Main Kanban board

Plan work across configurable columns, priorities, assignees, labels, due dates, subtasks, blockers, and recurring tasks. Switch between Board, Table, Timeline, Calendar, and Analytics without leaving the project.

![Main Kanban board with backlog, in-progress, and completed work](docs/screenshots/main-kanban-board.png)

### Timeline view

See task schedules and dependencies at a glance with day, week, and month zoom levels.

![Timeline view showing scheduled project work](docs/screenshots/timeline-view.png)

### Service Desk and approvals

Centralize IT, access, purchase, and technical requests. Support teams can triage and assign tickets, while independent reviewers handle approval gates with a recorded history.

![Service Desk approval queue with pending requests](docs/screenshots/service-desk-approvals.png)

### AI board summary

Generate project digests, stand-up notes, and health checks. Helios can also extract actionable tasks from meeting notes, draft task content, and turn natural-language prompts into cards.

![AI-generated weekly board summary](docs/screenshots/ai-board-summary.png)

## What's included

- **Flexible project views:** Kanban, table, timeline, calendar, analytics, filters, sorting, search, CSV/JSON export, and CSV import.
- **Task workflows:** subtasks, labels, attachments, custom fields, recurrence, blockers, activity history, comments, and drag-and-drop movement.
- **Independent approvals:** reviewer assignment, revision-bound decisions, completion guards, changes requested, audit history, reminders, and escalation.
- **Service Desk:** request intake, team queues, assignment, private attachments, linked board tasks, approval gates, and resolution tracking.
- **My Work:** a cross-board view of assignments, due work, blocked tasks, approval requests, and Service Desk tickets.
- **AI assistance:** natural-language task creation, task extraction from notes, writing help, suggestions, daily usage limits, and board summaries.
- **Team collaboration:** direct and group chat, mentions, files, presence, notifications, audio/video calls, and screen sharing.
- **Operations tools:** LeaveDesk, employee directory and administration, account lifecycle controls, workspace email, and personalized themes.
- **Security boundaries:** Supabase Auth, row-level security, private storage policies, server-only service credentials, signed file reads, and transactional workflow operations.

## Latest updates

- Added the Helios Cosmic Solar interface across the landing page, authentication, workspace navigation, boards, settings, and product previews.
- Added task and Service Desk approval workflows with reviewer-only decisions, conflict handling, notifications, reminder scheduling, and retained history.
- Added Service Desk request intake, queues, ticket ownership, attachments, linked tasks, and approval-aware resolution.
- Added LeaveDesk for balances, requests, manager approvals, calendars, holidays, incidents, and organization insights.
- Added employee administration and account lifecycle workflows, including safe transfer requirements for account deletion.
- Added direct and group audio/video calls, camera previews, concurrent screen sharing, device controls, and compact call continuity while navigating.
- Added workspace email, AI-assisted drafting, board invitations, group management, personalized ringtones, and AI task extraction/board summaries.

## Tech stack

- Next.js 16.4 and React 19.2
- TypeScript 5 and Tailwind CSS 4
- Supabase Auth, PostgreSQL, Realtime, and Storage
- TanStack Query and Zustand
- dnd-kit for board interactions
- Groq for optional AI features
- Resend for optional transactional email
- LiveKit for optional calls, video, and screen sharing
- Vitest, Testing Library, PGlite, and ESLint

## Local setup

Use Node.js 24 or later (CI uses Node 24).

1. Install dependencies:

   ```sh
   npm ci --ignore-scripts
   ```

2. Copy `.env.example` to `.env.local`. Supply the Supabase public URL and anon key, the server-only service-role key, and the deployed `NEXT_PUBLIC_APP_URL` when applicable.
3. Provision a Supabase project and apply the SQL files in `supabase/migrations` in filename order. For an existing project, inspect migration history first and apply only missing migrations. Read the [database rollout guide](docs/database-rollout.md) before the audit hardening migration.
4. In Supabase Auth, configure the site URL and allow `${APP_URL}/callback` as a redirect URL. Google OAuth requires provider configuration in Supabase; `NEXT_PUBLIC_GOOGLE_CLIENT_ID` only controls button visibility.
5. Configure email confirmation and recovery deliberately. Confirmation and recovery emails must return to `/callback` with an internal `next` path (`/update-password` for recovery).
6. Start the app:

   ```sh
   npm run dev
   ```

7. Open [http://localhost:3000](http://localhost:3000).

The service-role key is used only on the server for notifications, storage provisioning, account operations, and atomic AI quota reservations. Never expose it through a `NEXT_PUBLIC_` variable.

## Optional services

- **Email:** set `RESEND_API_KEY`, a verified `RESEND_FROM` sender, and `NEXT_PUBLIC_APP_URL`. Provider acceptance does not guarantee inbox delivery.
- **AI:** set `GROQ_API_KEY`, `AI_ENABLED=true`, and optionally `AI_MODEL`. Every provider attempt reserves one of 50 attempts per user per UTC day, including failed attempts and the connection test.
- **Workflow reminders:** set a nonempty `CRON_SECRET` on Vercel. `vercel.json` schedules the reminder route for 08:00 UTC daily; the endpoint authenticates its bearer secret independently of browser sessions.
- **Calls and screen sharing:** configure the LiveKit credentials documented in [audio calls](docs/audio-calls.md) and [video/screen sharing](docs/video-screen-sharing.md).
- **Storage:** migrations create public avatars plus private card attachments, chat files, Service Desk files, and LeaveDesk files with ownership and membership policies.
- **Performance telemetry:** Vercel Speed Insights is enabled. Dynamic workspace identifiers and query values are removed before events are sent; see [combined release readiness](docs/release-readiness.md) for payload, limits, and the seven-day review.

## Verification

```sh
npm test
npm run lint
npm run typecheck
npm run build
npm audit --omit=dev
```

Tests use disposable PGlite PostgreSQL instances and controlled route/UI boundaries, so they do not require live Supabase credentials, email delivery, or AI calls. The fresh-migration suite runs the SQL chain against Supabase-like auth and storage fixtures; it does not replace staging verification against the target project's grants, extensions, and migration history.

The production build requires `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Nonfunctional placeholders are suitable only for compilation checks. The build also fetches the Google Inter font and therefore needs network access.

`.github/workflows/checks.yml` runs tests, lint, type checking, the production build, and the production dependency audit.

## Deployment and operations

- [Database rollout](docs/database-rollout.md)
- [Workflow approvals and notifications](docs/workflows.md)
- [Service Desk](docs/service-desk.md)
- [LeaveDesk rollout](docs/leave-desk-rollout.md)
- [Employee administration](docs/employee-admin.md)
- [Workspace email](docs/deployment/helios-email.md)
- [Audit fix status](docs/audit-fix-status.md)
- [Combined release readiness](docs/release-readiness.md)

Apply required migrations before deploying matching application routes. Local tests do not mutate production data, run production migrations, or deploy the application.
