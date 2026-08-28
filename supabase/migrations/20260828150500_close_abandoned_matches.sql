-- Close abandoned active rooms + tighten live match list filtering.

create or replace function public.close_abandoned_match(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_metrics public.vote_metrics%rowtype;
  v_p1 integer := 0;
  v_p2 integer := 0;
  v_total integer := 0;
  v_outcome text := 'draw';
  v_payload jsonb;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select *
  into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'Room not found' using errcode = 'P0002';
  end if;

  if v_room.status in ('finished', 'cancelled') then
    return jsonb_build_object(
      'room_id', v_room.id,
      'room_code', v_room.room_code,
      'status', v_room.status,
      'closed', false
    );
  end if;

  if v_room.status is distinct from 'active' then
    raise exception 'Match is not active' using errcode = 'P0001';
  end if;

  select *
  into v_metrics
  from public.vote_metrics
  where room_id = p_room_id;

  v_p1 := coalesce(v_metrics.player_1_votes, 0);
  v_p2 := coalesce(v_metrics.player_2_votes, 0);
  v_total := coalesce(v_metrics.total_votes, 0);

  if v_total > 0 then
    if v_p1 > v_p2 then
      v_outcome := 'player_1';
    elsif v_p2 > v_p1 then
      v_outcome := 'player_2';
    else
      v_outcome := 'draw';
    end if;
  end if;

  update public.rooms
  set
    status = 'finished',
    ends_at = now(),
    finished_at = now(),
    winner_outcome = v_outcome,
    winner_player_id = case
      when v_outcome = 'player_1' then (
        select id from public.room_players
        where room_id = p_room_id and player_slot = 1
      )
      when v_outcome = 'player_2' then (
        select id from public.room_players
        where room_id = p_room_id and player_slot = 2
      )
      else null
    end,
    viewer_count = 0
  where id = p_room_id
  returning * into v_room;

  v_payload := jsonb_build_object(
    'room_id', v_room.id,
    'room_code', v_room.room_code,
    'status', v_room.status,
    'closed', true
  );

  begin
    perform realtime.send(
      v_payload || jsonb_build_object('event', 'match_finished'),
      'match_finished',
      'room:' || v_room.room_code,
      false
    );
  exception
    when others then
      null;
  end;

  return v_payload;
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
    and r.finished_at is null
    and r.ends_at is not null
    and r.ends_at > now();

  return v_result;
end;
$$;

revoke all on function public.close_abandoned_match(uuid) from public;
grant execute on function public.close_abandoned_match(uuid) to authenticated;
