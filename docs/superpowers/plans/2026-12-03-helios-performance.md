# Helios Dashboard Performance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove Helios dashboard request waste and replace row-heavy dashboard aggregation with one RLS-safe database snapshot.

**Architecture:** Keep the existing Next.js/Supabase architecture. Add one additive PostgreSQL RPC for dashboard metrics, render dashboard widgets from server-fetched props, parallelize independent shell queries, and make the existing call provider feature/visibility aware.

**Tech Stack:** Next.js 16.4.3, React 19, TypeScript, Supabase/PostgreSQL, Vitest, Testing Library, PGlite.

**Spec:** `docs/superpowers/specs/2026-12-03-helios-performance-design.md`

## Global Constraints

- Preserve existing dashboard copy, layout, call behavior, and RLS visibility.
- Use an additive migration; do not delete or rewrite user data.
- Disabled calling performs zero background `/api/calls` requests.
- Enabled calling refreshes immediately and every 10 seconds only while the document is visible.
- Do not add `fast-anything` or another dependency.

## Review Focus

- A user with access to multiple boards must receive only metrics for boards allowed by existing RLS.
- Boards with no cards or no columns must still return zeroed metrics.
- Due-this-week must exclude overdue cards and include the next seven days.
- A hidden tab must not continue polling, and returning to visible must refresh promptly.
- Authentication or Supabase query failures must not render partial dashboard data as valid.

---

### Task 1: RLS-safe dashboard snapshot

**Files:**
- Create: `supabase/migrations/20261203_dashboard_performance.sql`
- Create: `tests/database/dashboard-performance.test.ts`

**Interfaces:**
- Produces: `public.dashboard_snapshot() returns jsonb` with `{ stats, boards }`.
- Produces: `stats` fields `totalBoards`, `totalCards`, `dueThisWeek`, `overdue`, `teamMembers`.
- Produces: `boards[boardId]` fields `total`, `done`, `overdue`.

- [ ] **Step 1: Write the failing database tests** for authenticated RLS scope, zero-board output, completed/overdue preservation, and the seven-day due window.
- [ ] **Step 2: Run `npm.cmd test -- tests/database/dashboard-performance.test.ts`** and verify failure because `dashboard_snapshot()` does not exist.
- [ ] **Step 3: Add the additive migration** using invoker RLS, aggregate CTEs, authenticated-only execute permission, and composite indexes for final-column and board/due-date lookups.
- [ ] **Step 4: Run `npm.cmd test -- tests/database/dashboard-performance.test.ts`** and verify all snapshot tests pass.
- [ ] **Step 5: Commit** as `perf: aggregate dashboard metrics in postgres`.

### Task 2: Server-render dashboard data and parallelize shell reads

**Files:**
- Create: `src/lib/dashboard/types.ts`
- Create: `tests/dashboard/dashboard-components.test.tsx`
- Create: `tests/dashboard/dashboard-routes.test.ts`
- Create: `tests/dashboard/dashboard-layout.test.tsx`
- Modify: `src/components/dashboard/dashboard-stats.tsx`
- Modify: `src/components/dashboard/recent-activity.tsx`
- Modify: `src/app/(dashboard)/dashboard/page.tsx`
- Modify: `src/app/(dashboard)/layout.tsx`
- Modify: `src/app/api/dashboard/stats/route.ts`

**Interfaces:**
- Consumes: `dashboard_snapshot()` from Task 1.
- Produces: `DashboardStatsData`, `BoardStats`, `DashboardSnapshot`, and `DashboardActivityItem` types.
- Produces: `DashboardStats({ stats })` and `RecentActivity({ items })` presentational components.

- [ ] **Step 1: Write failing component tests** proving supplied stats/activity render without browser fetches.
- [ ] **Step 2: Write failing route test** proving `/api/dashboard/stats` returns the RPC `stats` object from one authenticated RPC call.
- [ ] **Step 3: Write failing layout test** proving all independent shell reads are initiated before the delayed employment read resolves.
- [ ] **Step 4: Run the three focused test files** and verify each fails for the missing behavior.
- [ ] **Step 5: Implement server-rendered dashboard props, RPC consumption, explicit error handling, and `Promise.all` shell/page reads.**
- [ ] **Step 6: Run the three focused tests plus Task 1's database test** and verify they pass.
- [ ] **Step 7: Commit** as `perf: server render dashboard overview`.

### Task 3: Feature-aware, visibility-aware call status refresh

**Files:**
- Modify: `tests/auth-chat/audio-ui.test.tsx`
- Modify: `tests/auth-chat/audio-routes.test.ts`
- Modify: `src/components/calls/call-provider.tsx`
- Modify: `src/app/(dashboard)/layout.tsx`
- Modify: `src/app/api/calls/route.ts`

**Interfaces:**
- Produces: `CallProvider({ currentUserId, enabled, children })`, with `enabled` defaulting to `true` for compatibility.
- Consumes: `callConfiguration()?.enabled` in the dashboard layout.

- [ ] **Step 1: Add failing UI tests** proving disabled providers never fetch, visible providers use a 10-second cadence, hidden tabs pause, and visibility restoration refreshes.
- [ ] **Step 2: Add a failing route assertion** proving read-only call status does not invoke media cleanup.
- [ ] **Step 3: Run the two focused audio test files** and verify the new tests fail for the intended reasons.
- [ ] **Step 4: Implement feature/visibility-aware refresh and wire the server feature flag; remove cleanup from GET only.**
- [ ] **Step 5: Run the two focused audio test files** and verify they pass.
- [ ] **Step 6: Commit** as `perf: eliminate idle call polling`.

### Task 4: Whole-branch verification

**Files:**
- Verify all modified files and generated build output only.

**Interfaces:**
- Consumes: Tasks 1-3.
- Produces: verification evidence; no new product surface.

- [ ] **Step 1: Run `npm.cmd test`** and require zero failures.
- [ ] **Step 2: Run `npm.cmd run lint`** and require zero errors.
- [ ] **Step 3: Run `npm.cmd run typecheck`** and require exit code 0.
- [ ] **Step 4: Run `npm.cmd run build`** and require exit code 0.
- [ ] **Step 5: Review the full branch against the spec and fix only Critical/Important findings through RED→GREEN tests.**
