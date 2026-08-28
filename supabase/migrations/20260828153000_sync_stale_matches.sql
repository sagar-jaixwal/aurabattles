-- Auto-close stale "active" rooms so finished/abandoned matches leave the live list immediately.

create or replace function public.sync_stale_active_matches()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room record;
  v_metrics public.vote_metrics%rowtype;
  v_outcome text;
  v_p1 integer;
  v_p2 integer;
  v_total integer;
begin
  for v_room in
    select r.id
    from public.rooms r
    where r.status = 'active'
      and r.finished_at is null
      and (
        r.ends_at <= now()
        or (
          coalesce(r.viewer_count, 0) = 0
          and r.started_at < now() - interval '45 seconds'
        )
      )
    for update of r
  loop
    insert into public.vote_metrics (room_id)
    values (v_room.id)
    on conflict (room_id) do nothing;

    select *
    into v_metrics
    from public.vote_metrics
    where room_id = v_room.id;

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
    else
      v_outcome := 'draw';
    end if;

    update public.rooms
    set
      status = 'finished',
      ends_at = least(ends_at, now()),
      finished_at = now(),
      winner_outcome = v_outcome,
      winner_player_id = case
        when v_outcome = 'player_1' then (
          select id from public.room_players
          where room_id = v_room.id and player_slot = 1
        )
        when v_outcome = 'player_2' then (
          select id from public.room_players
          where room_id = v_room.id and player_slot = 2
        )
        else null
      end,
      viewer_count = 0
    where id = v_room.id;
  end loop;
end;
$$;

create or replace function public.player_exit_match(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_membership public.room_players%rowtype;
  v_room public.rooms%rowtype;
  v_metrics public.vote_metrics%rowtype;
  v_outcome text;
  v_winner_player_id uuid;
  v_opponent_count integer;
  v_p1 integer := 0;
  v_p2 integer := 0;
  v_total integer := 0;
  v_p1_pct numeric(5, 2) := 0;
  v_p2_pct numeric(5, 2) := 0;
  v_payload jsonb;
  v_new_status text;
begin
  if v_user_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select *
  into v_membership
  from public.room_players
  where room_id = p_room_id
    and user_id = v_user_id;

  if not found then
    raise exception 'Only match players can exit the match'
      using errcode = '42501';
  end if;

  select *
  into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'Room not found' using errcode = 'P0002';
  end if;

  insert into public.vote_metrics (room_id)
  values (p_room_id)
  on conflict (room_id) do nothing;

  select *
  into v_metrics
  from public.vote_metrics
  where room_id = p_room_id;

  v_p1 := coalesce(v_metrics.player_1_votes, 0);
  v_p2 := coalesce(v_metrics.player_2_votes, 0);
  v_total := coalesce(v_metrics.total_votes, 0);
  v_p1_pct := coalesce(v_metrics.player_1_percentage, 0);
  v_p2_pct := coalesce(v_metrics.player_2_percentage, 0);

  if v_room.status in ('finished', 'cancelled') then
    v_outcome := coalesce(v_room.winner_outcome, 'draw');

    return jsonb_build_object(
      'room_id', v_room.id,
      'room_code', v_room.room_code,
      'status', v_room.status,
      'winner', v_outcome,
      'winner_player_id', v_room.winner_player_id,
      'player_1_votes', v_p1,
      'player_2_votes', v_p2,
      'total_votes', v_total,
      'player_1_percentage', v_p1_pct,
      'player_2_percentage', v_p2_pct,
      'started_at', v_room.started_at,
      'ends_at', v_room.ends_at,
      'finished_at', v_room.finished_at,
      'finalized', false,
      'ended_reason', 'already_ended'
    );
  end if;

  if v_room.status is distinct from 'active' then
    raise exception 'Match is not active' using errcode = 'P0001';
  end if;

  select count(*)
  into v_opponent_count
  from public.room_players
  where room_id = p_room_id
    and user_id is distinct from v_user_id;

  if v_total > 0 then
    if v_p1 > v_p2 then
      v_outcome := 'player_1';
    elsif v_p2 > v_p1 then
      v_outcome := 'player_2';
    else
      v_outcome := 'draw';
    end if;
    v_new_status := 'finished';
  elsif v_opponent_count > 0 then
    if v_membership.player_slot = 1 then
      v_outcome := 'player_2';
    else
      v_outcome := 'player_1';
    end if;
    v_new_status := 'finished';
  else
    v_outcome := 'draw';
    v_new_status := 'cancelled';
  end if;

  v_winner_player_id := null;
  if v_outcome = 'player_1' then
    select id into v_winner_player_id
    from public.room_players
    where room_id = p_room_id and player_slot = 1;
  elsif v_outcome = 'player_2' then
    select id into v_winner_player_id
    from public.room_players
    where room_id = p_room_id and player_slot = 2;
  end if;

  update public.rooms
  set
    status = v_new_status,
    ends_at = now(),
    finished_at = now(),
    winner_outcome = v_outcome,
    winner_player_id = v_winner_player_id,
    viewer_count = 0
  where id = p_room_id
  returning * into v_room;

  v_payload := jsonb_build_object(
    'room_id', v_room.id,
    'room_code', v_room.room_code,
    'status', v_room.status,
    'winner', v_outcome,
    'winner_player_id', v_room.winner_player_id,
    'player_1_votes', v_p1,
    'player_2_votes', v_p2,
    'total_votes', v_total,
    'player_1_percentage', v_p1_pct,
    'player_2_percentage', v_p2_pct,
    'started_at', v_room.started_at,
    'ends_at', v_room.ends_at,
    'finished_at', v_room.finished_at,
    'finalized', true,
    'ended_reason', 'player_exit'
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

grant execute on function public.sync_stale_active_matches() to postgres, service_role;

