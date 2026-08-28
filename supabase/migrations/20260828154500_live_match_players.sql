-- Live list: only matches with someone on the page + show player display names.

create or replace function public.list_active_matches()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  perform public.sync_stale_active_matches();

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'room_code', r.room_code,
        'status', r.status,
        'started_at', r.started_at,
        'ends_at', r.ends_at,
        'viewer_count', r.viewer_count,
        'total_votes', coalesce(vm.total_votes, 0),
        'player_1_name', coalesce(p1.display_name, 'Player 1'),
        'player_2_name', coalesce(p2.display_name, 'Player 2')
      )
      order by r.viewer_count desc, r.started_at desc
    ),
    '[]'::jsonb
  )
  into v_result
  from public.rooms r
  left join public.vote_metrics vm on vm.room_id = r.id
  left join public.room_players rp1
    on rp1.room_id = r.id and rp1.player_slot = 1
  left join public.profiles p1 on p1.id = rp1.user_id
  left join public.room_players rp2
    on rp2.room_id = r.id and rp2.player_slot = 2
  left join public.profiles p2 on p2.id = rp2.user_id
  where r.status = 'active'
    and r.finished_at is null
    and r.ends_at is not null
    and r.ends_at > now()
    and coalesce(r.viewer_count, 0) > 0;

  return v_result;
end;
$$;
