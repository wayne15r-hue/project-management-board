# Combined release readiness

This document is the evidence ledger and operator checklist for the security, migration, and dashboard-performance release. A green local build is necessary but does not authorize a merge or production change.

## Repository evidence

- Release candidate dependency pair: `next@16.5.1` and `eslint-config-next@16.5.1`.
- `npm audit --omit=dev --audit-level=moderate`: zero vulnerabilities.
- Full `npm audit`: zero vulnerabilities; no forced upgrade or downgrade was used.
- The `verify` job in `.github/workflows/checks.yml` runs tests, lint, type-check, the production build, compiled-proxy verification, and the production audit.
- Vercel Speed Insights 2.1.1 is mounted at the root, but its `beforeSend` allowlist sends only the top-level `/dashboard` metric after removing query values. Every dynamic workspace page, unknown route, or route/URL mismatch is dropped. Root metadata also sets `no-referrer`, so the SDK and collection request do not receive a private path through the `Referer` header; previously data-derived card and person form-control IDs also use opaque React IDs.
- `NEXT_PUBLIC_APP_URL` supplies `metadataBase`. A production build with `https://helios.example` emitted that origin for `og:url`, `og:image`, and `twitter:image` without the fallback warning.
- The deterministic dashboard boundary test fixes the migration clock and proves that a task due at the exact clock instant is not overdue, the exact seven-day edge is included, and one millisecond beyond it is excluded.

## GitHub merge gate

Observed in authenticated repository settings on 14 December 2026: the active `Protect main release gate` ruleset targets the default `main` branch, requires a pull request and the `verify` status check on an up-to-date branch, blocks force pushes and deletion, and has an empty bypass list. Required approvals remain zero, so the automated gate—not a human-review count—is the configured minimum.

Before merge, confirm the ruleset remains active, `verify` is green on the latest revision, and Vercel will deploy production only from the protected `main` merge. Do not push the release commit directly.

## Supabase migration reconciliation gate

Verified in production on 14 December 2026. The live bodies of `dashboard_snapshot()` and `audio_cleanup_pending(uuid)`, both indexes below, function owners, security-definer settings, and execution grants match the repository. The existing text-valued ledger uses full filename stems where date prefixes collide. Two history-only entries were inserted and read back successfully using that convention, with `statements` left null. No application DDL was replayed.

| Recorded version | Name |
|---|---|
| `20261203_dashboard_performance` | `dashboard_performance` |
| `20261203_z_call_cleanup_status` | `z_call_cleanup_status` |

The two manually deployed candidates are:

- `20261203_dashboard_performance.sql`
- `20261203_z_call_cleanup_status.sql`

They share the `20261203` date prefix. Before changing `supabase_migrations.schema_migrations`, run read-only inspection in the intended production project and save the results in the release record:

```sql
select version, name
from supabase_migrations.schema_migrations
where version like '20261203%'
order by version, name;

select
  p.proname,
  pg_get_function_identity_arguments(p.oid) as arguments,
  pg_get_userbyid(p.proowner) as owner,
  p.prosecdef as security_definer,
  pg_get_functiondef(p.oid) as definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('dashboard_snapshot', 'audio_cleanup_pending')
order by p.proname, arguments;

select indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and indexname in ('idx_columns_board_position', 'idx_cards_board_due')
order by indexname;

select routine_name, grantee, privilege_type
from information_schema.routine_privileges
where specific_schema = 'public'
  and routine_name in ('dashboard_snapshot', 'audio_cleanup_pending')
order by routine_name, grantee, privilege_type;
```

Compare the definitions, indexes, and grants with the repository files before repairing history. If the production ledger stores only the shared date prefix and therefore cannot represent both files unambiguously, stop: do not mark either migration applied until the naming/history convention is resolved. Never replay verified production DDL merely to manufacture a ledger entry.

## Performance and index evidence

The complete inner query below was run under the authenticated role with a representative existing account on 14 December 2026. Planning took 2.417 ms and execution took 32.852 ms. The plan used `idx_columns_board_position` for final-column lookup. Cards used a sequential scan over a small table, returning 26 visible rows and filtering 28. Shared reads were zero. This sample supports retaining the existing indexes while the larger-fixture comparison remains pending.

An initial same-browser warm-cache check used one warm-up and five reloads. Time from starting the reload until the All Boards heading was observed had a median of 2.043 s on current production (range 1.826–2.602 s) and 2.878 s on the release preview (range 2.550–3.205 s). These wall-clock observations include browser automation overhead. Navigation Timing and resource entries were unavailable in the browser interface. They cannot establish a paint-time regression or request counts. The baseline sign-in and controlled comparison remain pending.

On 15 December 2026, all three deployments were checked in Brave with the same Omkar account and unchanged production data. Each fully loaded dashboard showed 8 boards, 22 cards, 12 overdue, 0 due this week, 2 members, and recent activity. Five alternating reload observations after warm-up gave the following time-to-heading samples in milliseconds. They include automation overhead and heading visibility can precede data arrival, so the results provide a limited browser comparison. Browser API request counts, first paint, and response timings remain unmeasured through this interface.

| Deployment | Samples (ms) | Median (ms) | Range (ms) |
|---|---|---:|---|
| Baseline `068b444` | 3775, 4176, 4205, 4048, 2622 | 4048 | 2622–4205 |
| Deployed optimization `cbaf8b3` | 4720, 1860, 2236, 2082, 2503 | 2236 | 1860–4720 |
| Release candidate `d306555` | 8557, 2444, 2576, 2962, 2334 | 2576 | 2334–8557 |

The candidate had a single slow outlier. Its median was lower than the baseline and higher than current production. An earlier alternating candidate/production sample had medians of 2538/2392 ms with overlapping ranges. The observations do not establish a repeatable application regression. Release proceeds with the local regression suite and authenticated behavior checks, with field performance follow-up after deployment. No percentage improvement is claimed.

Use the same seeded workspace, account, browser version, viewport, device profile, network profile, and cold/warm-cache sequence for each candidate:

| Candidate | Commit | Dashboard browser API requests | Dashboard response | First dashboard paint | Database snapshot |
|---|---|---:|---:|---:|---:|
| Pre-optimization | `068b444` | record | record | record | record |
| Deployed optimization | record deployed SHA | record | record | record | record |
| Release candidate | record PR SHA | record | record | record | record |

Run at least five measured iterations after one warm-up and report the median, range, and run-to-run variation. The release acceptance remains behavioral: dashboard stats/activity use no former browser API fetches; calls make zero background status requests when disabled; visible enabled tabs poll every ten seconds; hidden tabs pause and refresh on return. Investigate a repeatable regression before merge rather than inventing a percentage target after measurement.

For a representative authenticated account, substitute its UUID locally and retain `EXPLAIN (ANALYZE, BUFFERS)` output without publishing the identifier. This is the actual inner aggregate used by `dashboard_snapshot()`, including the unconditional cards join and due-date `FILTER` expressions:

```sql
begin;
set local role authenticated;
set local request.jwt.claim.sub = '<representative-user-id>';

explain (analyze, buffers, verbose)
with accessible_boards as materialized (
  select b.id
  from public.boards b
),
final_columns as (
  select
    b.id as board_id,
    (
      select c.id
      from public.columns c
      where c.board_id = b.id
      order by c.position desc, c.id desc
      limit 1
    ) as final_column_id
  from accessible_boards b
),
board_rollup as (
  select
    b.id as board_id,
    count(c.id)::integer as total,
    count(c.id) filter (where c.column_id = f.final_column_id)::integer as done,
    count(c.id) filter (
      where c.due_date < statement_timestamp()
    )::integer as overdue,
    count(c.id) filter (
      where c.due_date >= statement_timestamp()
        and c.due_date <= statement_timestamp() + interval '7 days'
    )::integer as due_this_week
  from accessible_boards b
  left join final_columns f on f.board_id = b.id
  left join public.cards c on c.board_id = b.id
  group by b.id, f.final_column_id
),
visible_members as (
  select auth.uid() as user_id
  where auth.uid() is not null
  union
  select tm.user_id
  from public.team_members tm
),
summary as (
  select
    count(*)::integer as total_boards,
    coalesce(sum(r.total), 0)::integer as total_cards,
    coalesce(sum(r.due_this_week), 0)::integer as due_this_week,
    coalesce(sum(r.overdue), 0)::integer as overdue
  from board_rollup r
)
select jsonb_build_object(
  'stats', jsonb_build_object(
    'totalBoards', s.total_boards,
    'totalCards', s.total_cards,
    'dueThisWeek', s.due_this_week,
    'overdue', s.overdue,
    'teamMembers', (select count(*)::integer from visible_members)
  ),
  'boards', coalesce(
    (
      select jsonb_object_agg(
        r.board_id::text,
        jsonb_build_object(
          'total', r.total,
          'done', r.done,
          'overdue', r.overdue
        )
      )
      from board_rollup r
    ),
    '{}'::jsonb
  )
)
from summary s;

rollback;
```

The snapshot plan above is the authoritative dashboard evidence. To evaluate `idx_cards_board_due` separately, an additional selective `board_id` plus due-date probe may be recorded, but it does not replace the snapshot plan. Keep the index when either plan uses it or its write/storage cost is justified by representative latency. Do not replace it solely because a small table legitimately chooses a sequential scan.

## Speed Insights follow-up

The free tier retains up to 10,000 events over the rolling 30-day team allocation; collection pauses rather than charging when that allocation is exceeded. Every event contains route/URL, network, browser, device, OS, country, metric attribution, SDK version, and receive time. Helios removes private identifiers and query values before sending.

Seven days after production deployment, record sample size and dashboard p75 load/responsiveness metrics available to the project. If the plan exposes only the Real Experience Score, traffic is sparse, or no comparable historical sample exists, label the field comparison inconclusive and report the controlled results separately.

## Release and smoke test

1. Resolve the GitHub protection and Supabase ledger gates above.
2. Capture controlled preview measurements and the representative query plan.
3. Require a green `verify` job on the latest pull-request revision.
4. Merge once to protected `main`; do not push the release commit directly.
5. Verify the Vercel production commit equals the approved merge commit.
6. Smoke-test sign-in, dashboard totals/activity, and call status against production.
7. If a core path fails, choose rollback or a forward fix promptly. Rolling back the application also restores the previous dependency advisories, so include that security impact in the decision.
