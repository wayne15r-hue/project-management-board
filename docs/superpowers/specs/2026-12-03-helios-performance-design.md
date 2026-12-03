# Helios Dashboard Performance Design

## Intent

Make the signed-in Helios dashboard materially lighter without changing its visible product behavior. The current hot path repeatedly polls calling state even when calling is disabled, downloads every card and column to compute counts, hydrates two widgets before fetching their data, and serializes independent shell queries.

## Goals

- Make disabled calling produce zero background `/api/calls` requests.
- Keep enabled incoming calls responsive while reducing polling and pausing it in hidden tabs.
- Compute dashboard totals and per-board progress inside PostgreSQL, with existing RLS visibility preserved.
- Render dashboard statistics and recent activity in the initial server response.
- Start independent dashboard-shell reads concurrently and fail explicitly when they fail.

## Non-goals

- Do not add Rust or `fast-anything`; current bottlenecks are database/network round trips, not CPU-bound JavaScript.
- Do not redesign the dashboard or change call semantics.
- Do not remove compatibility API routes or perform destructive schema changes.
- Do not upgrade dependencies in this batch.

## Constraints

- Next.js 16.4.3 Server/Client Component boundaries must remain valid.
- The database change must be additive, callable only by authenticated users, and safe under existing RLS.
- Existing results are preserved: overdue includes completed cards, due-this-week excludes overdue cards, and team-member totals include the current user.

## Approaches

1. **Application-only aggregation:** keep fetching rows and optimize the JavaScript loops. Rejected because it leaves the dominant transfer and database round trips intact.
2. **One PostgreSQL snapshot plus server rendering (selected):** add an RLS-safe aggregate RPC, consume it from the page and compatibility route, and pass results into presentational components. This removes row transfer and post-hydration fetches with an additive migration.
3. **Realtime calls and a full dashboard data service:** potentially removes polling and centralizes all reads, but adds publication/channel lifecycle work and rollout risk beyond this focused pass.

For calls, the selected compromise is feature-aware, visibility-aware polling: no requests when disabled; an immediate refresh plus a 10-second visible-tab cadence when enabled; refresh on focus, visibility restoration, and reconnect. Media cleanup stays on mutations and maintenance rather than every read-only status poll.

## Rollback

Application changes can be reverted while leaving the additive `dashboard_snapshot()` and `audio_cleanup_pending(uuid)` functions and indexes in place. A full database rollback drops those two functions and the two new composite indexes; no rows or existing objects are modified.
