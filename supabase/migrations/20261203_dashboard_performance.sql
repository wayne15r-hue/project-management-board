begin;

create index if not exists idx_columns_board_position
  on public.columns(board_id, position desc, id desc);

create index if not exists idx_cards_board_due
  on public.cards(board_id, due_date)
  where due_date is not null;

create or replace function public.dashboard_snapshot()
returns jsonb
language sql
stable
set search_path = ''
as $$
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
$$;

revoke all on function public.dashboard_snapshot() from public, anon, authenticated;
grant execute on function public.dashboard_snapshot() to authenticated;

commit;
