-- Require two real players before starting a match (remove solo instant-room testing).
--
-- Run in Supabase Dashboard → SQL Editor.
-- Role dropdown (bottom-right) must be "postgres" — NOT anon/authenticated.

grant usage on schema public to postgres, anon, authenticated, service_role;
grant create on schema public to postgres;

create or replace function public.join_matchmaking()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing_queue public.match_queue%rowtype;
  v_opponent public.match_queue%rowtype;
  v_room public.rooms%rowtype;
  v_queue public.match_queue%rowtype;
  v_code text;
  v_duration integer := 600;
  v_active_room_id uuid;
  v_player_count integer;
begin
  if v_user_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  insert into public.profiles (id, display_name)
  values (v_user_id, 'Player')
  on conflict (id) do nothing;

  -- Already in an open match as a player?
  select rp.room_id
  into v_active_room_id
  from public.room_players rp
  join public.rooms r on r.id = rp.room_id
  where rp.user_id = v_user_id
    and r.status in ('waiting', 'ready', 'active')
  order by r.created_at desc
  limit 1;

  if v_active_room_id is not null then
    select * into v_room from public.rooms where id = v_active_room_id;

    select count(*)
    into v_player_count
    from public.room_players
    where room_id = v_active_room_id;

    return jsonb_build_object(
      'status', 'matched',
      'room_id', v_room.id,
      'room_code', v_room.room_code,
      'already_in_match', true,
      'player_count', v_player_count
    );
  end if;

  -- Fresh queue entry: cancel any stale waiting row for this user.
  update public.match_queue
  set status = 'cancelled'
  where user_id = v_user_id
    and status = 'waiting';

  -- Already waiting?
  select *
  into v_existing_queue
  from public.match_queue
  where user_id = v_user_id
    and status = 'waiting'
  order by joined_at desc
  limit 1
  for update;

  if found then
    return jsonb_build_object(
      'status', 'waiting',
      'queue_id', v_existing_queue.id
    );
  end if;

  -- Claim oldest waiting opponent.
  select *
  into v_opponent
  from public.match_queue
  where status = 'waiting'
    and user_id is distinct from v_user_id
  order by joined_at asc
  limit 1
  for update skip locked;

  if not found then
    insert into public.match_queue (user_id, status)
    values (v_user_id, 'waiting')
    returning * into v_queue;

    -- Another player may have queued concurrently — retry pairing once.
    select *
    into v_opponent
    from public.match_queue
    where status = 'waiting'
      and user_id is distinct from v_user_id
    order by joined_at asc
    limit 1
    for update skip locked;

    if not found then
      select *
      into v_queue
      from public.match_queue
      where user_id = v_user_id
        and status = 'matched'
      order by joined_at desc
      limit 1;

      if found and v_queue.matched_room_id is not null then
        select * into v_room from public.rooms where id = v_queue.matched_room_id;
        if found and v_room.status in ('waiting', 'ready', 'active') then
          return jsonb_build_object(
            'status', 'matched',
            'room_id', v_room.id,
            'room_code', v_room.room_code,
            'queue_id', v_queue.id,
            'player_count', 2
          );
        end if;
      end if;

      return jsonb_build_object(
        'status', 'waiting',
        'queue_id', v_queue.id
      );
    end if;
  end if;

  -- Pair with opponent: create one shared room for both players.
  loop
    v_code := public.generate_room_code();
    begin
      insert into public.rooms (
        room_code,
        status,
        duration_seconds,
        started_at,
        ends_at
      )
      values (
        v_code,
        'active',
        v_duration,
        now(),
        now() + make_interval(secs => v_duration)
      )
      returning * into v_room;
      exit;
    exception
      when unique_violation then
        null;
    end;
  end loop;

  insert into public.room_players (room_id, user_id, player_slot, is_ready)
  values
    (v_room.id, v_opponent.user_id, 1, false),
    (v_room.id, v_user_id, 2, false);

  insert into public.vote_metrics (room_id)
  values (v_room.id)
  on conflict (room_id) do nothing;

  update public.match_queue
  set
    status = 'matched',
    matched_room_id = v_room.id
  where id = v_opponent.id;

  update public.match_queue
  set
    status = 'matched',
    matched_room_id = v_room.id
  where user_id = v_user_id
    and status = 'waiting';

  if not found then
    insert into public.match_queue (user_id, status, matched_room_id)
    values (v_user_id, 'matched', v_room.id)
    returning * into v_queue;
  else
    select *
    into v_queue
    from public.match_queue
    where user_id = v_user_id
      and status = 'matched'
    order by joined_at desc
    limit 1;
  end if;

  return jsonb_build_object(
    'status', 'matched',
    'room_id', v_room.id,
    'room_code', v_room.room_code,
    'queue_id', v_queue.id,
    'player_count', 2
  );
end;
$$;

create or replace function public.matchmaking_status()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_queue public.match_queue%rowtype;
  v_room public.rooms%rowtype;
  v_player_count integer;
begin
  if v_user_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select *
  into v_queue
  from public.match_queue
  where user_id = v_user_id
  order by joined_at desc
  limit 1;

  if not found then
    return jsonb_build_object('status', 'idle');
  end if;

  if v_queue.status = 'matched' and v_queue.matched_room_id is not null then
    select * into v_room from public.rooms where id = v_queue.matched_room_id;
    if found and v_room.status in ('waiting', 'ready', 'active') then
      select count(*)
      into v_player_count
      from public.room_players
      where room_id = v_room.id;

      return jsonb_build_object(
        'status', 'matched',
        'room_id', v_room.id,
        'room_code', v_room.room_code,
        'player_count', v_player_count
      );
    end if;
  end if;

  if v_queue.status = 'waiting' then
    return jsonb_build_object(
      'status', 'waiting',
      'queue_id', v_queue.id
    );
  end if;

  return jsonb_build_object('status', v_queue.status);
end;
$$;

revoke all on function public.join_matchmaking() from public;
grant execute on function public.join_matchmaking() to authenticated;

revoke all on function public.matchmaking_status() from public;
grant execute on function public.matchmaking_status() to authenticated;

revoke all on function public.leave_matchmaking() from public;
grant execute on function public.leave_matchmaking() to authenticated;
