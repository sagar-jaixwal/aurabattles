-- Battle history / leaderboard: keep peak viewers after match ends.

alter table public.rooms
  add column if not exists peak_viewer_count integer not null default 0;

update public.rooms
set peak_viewer_count = greatest(peak_viewer_count, viewer_count)
where peak_viewer_count < viewer_count;

create index if not exists idx_rooms_finished_peak_viewers
  on public.rooms (status, peak_viewer_count desc, finished_at desc);

-- Always raise peak when live viewer_count changes (including before it is zeroed).
create or replace function public.rooms_preserve_peak_viewers()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.peak_viewer_count := greatest(
    coalesce(old.peak_viewer_count, 0),
    coalesce(new.peak_viewer_count, 0),
    coalesce(old.viewer_count, 0),
    coalesce(new.viewer_count, 0)
  );
  return new;
end;
$$;

drop trigger if exists trg_rooms_preserve_peak_viewers on public.rooms;
create trigger trg_rooms_preserve_peak_viewers
  before update of viewer_count, peak_viewer_count on public.rooms
  for each row
  execute function public.rooms_preserve_peak_viewers();

create or replace function public.update_room_viewer_count(
  p_room_code text,
  p_count integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := greatest(coalesce(p_count, 0), 0);
begin
  update public.rooms
  set
    viewer_count = v_count,
    peak_viewer_count = greatest(peak_viewer_count, v_count)
  where room_code = p_room_code
    and status = 'active';
end;
$$;

create or replace function public.list_finished_matches(p_limit integer default 50)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_result jsonb;
begin
  select coalesce(
    jsonb_agg(row_data order by peak_viewers desc, finished_at desc nulls last),
    '[]'::jsonb
  )
  into v_result
  from (
    select
      jsonb_build_object(
        'id', r.id,
        'room_code', r.room_code,
        'status', r.status,
        'winner', coalesce(r.winner_outcome, 'draw'),
        'started_at', r.started_at,
        'ends_at', r.ends_at,
        'finished_at', r.finished_at,
        'viewer_count', r.viewer_count,
        'peak_viewer_count', r.peak_viewer_count,
        'player_1_name', coalesce(nullif(trim(p1.display_name), ''), 'Player 1'),
        'player_2_name', coalesce(nullif(trim(p2.display_name), ''), 'Player 2'),
        'player_1_votes', coalesce(vm.player_1_votes, 0),
        'player_2_votes', coalesce(vm.player_2_votes, 0),
        'total_votes', coalesce(vm.total_votes, 0),
        'player_1_percentage', coalesce(vm.player_1_percentage, 0),
        'player_2_percentage', coalesce(vm.player_2_percentage, 0)
      ) as row_data,
      r.peak_viewer_count as peak_viewers,
      r.finished_at
    from public.rooms r
    left join public.vote_metrics vm on vm.room_id = r.id
    left join public.room_players rp1
      on rp1.room_id = r.id and rp1.player_slot = 1
    left join public.profiles p1 on p1.id = rp1.user_id
    left join public.room_players rp2
      on rp2.room_id = r.id and rp2.player_slot = 2
    left join public.profiles p2 on p2.id = rp2.user_id
    where r.status in ('finished', 'cancelled')
      and r.finished_at is not null
    order by r.peak_viewer_count desc, r.finished_at desc
    limit v_limit
  ) ranked;

  return v_result;
end;
$$;

revoke all on function public.list_finished_matches(integer) from public;
grant execute on function public.list_finished_matches(integer) to anon, authenticated;
grant execute on function public.update_room_viewer_count(text, integer) to authenticated;
