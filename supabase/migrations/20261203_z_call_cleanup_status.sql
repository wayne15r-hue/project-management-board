begin;

create or replace function public.audio_cleanup_pending(p_call_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select exists(
        select 1
        from public.audio_media_cleanup q
        where q.room_name = 'helios-' || c.id::text
      )
      from public.audio_calls c
      where c.id = p_call_id
        and public.is_conversation_member(c.conversation_id)
    ),
    false
  );
$$;

revoke all on function public.audio_cleanup_pending(uuid) from public, anon, authenticated;
grant execute on function public.audio_cleanup_pending(uuid) to authenticated;

commit;
