-- Live match browsing: persisted viewer counts + list RPC.

alter table public.rooms
  add column if not exists viewer_count integer not null default 0;

create index if not exists idx_rooms_active_viewers
  on public.rooms (status, viewer_count desc, started_at desc);

create or replace function public.update_room_viewer_count(
  p_room_code text,
  p_count integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.rooms
  set viewer_count = greatest(coalesce(p_count, 0), 0)
  where room_code = p_room_code
    and status = 'active';
end;
$$;

create or replace function public.list_active_matches()
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_result jsonb;
begin
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'room_code', r.room_code,
        'status', r.status,
        'started_at', r.started_at,
        'ends_at', r.ends_at,
        'viewer_count', r.viewer_count,
        'total_votes', coalesce(vm.total_votes, 0)
      )
      order by r.viewer_count desc, r.started_at desc
    ),
    '[]'::jsonb
  )
  into v_result
  from public.rooms r
  left join public.vote_metrics vm on vm.room_id = r.id
  where r.status = 'active'
    and r.ends_at is not null
    and r.ends_at > now();

  return v_result;
end;
$$;

revoke all on function public.update_room_viewer_count(text, integer) from public;
revoke all on function public.list_active_matches() from public;
grant execute on function public.update_room_viewer_count(text, integer) to authenticated;
grant execute on function public.list_active_matches() to anon, authenticated;
