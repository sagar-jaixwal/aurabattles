-- Testing mode: instant solo match, no active-match block, longer timer.
-- Revert or replace join_matchmaking for production 1v1 queue behavior.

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
  v_duration integer := 600; -- 10 minutes for testing
begin
  if v_user_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  insert into public.profiles (id, display_name)
  values (v_user_id, 'Player')
  on conflict (id) do nothing;

  -- Cancel stale waiting queue rows so re-join is always fresh.
  update public.match_queue
  set status = 'cancelled'
  where user_id = v_user_id
    and status = 'waiting';

  -- Claim oldest waiting opponent (skip self).
  select *
  into v_opponent
  from public.match_queue
  where status = 'waiting'
    and user_id is distinct from v_user_id
  order by joined_at asc
  limit 1
  for update skip locked;

  if not found then
    -- Solo testing: create an active room immediately (no second player required).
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
    values (v_room.id, v_user_id, 1, false);

    insert into public.vote_metrics (room_id)
    values (v_room.id)
    on conflict (room_id) do nothing;

    insert into public.match_queue (user_id, status, matched_room_id)
    values (v_user_id, 'matched', v_room.id)
    returning * into v_queue;

    return jsonb_build_object(
      'status', 'matched',
      'room_id', v_room.id,
      'room_code', v_room.room_code,
      'queue_id', v_queue.id,
      'solo', true
    );
  end if;

  -- Two players found: pair as before.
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

  insert into public.match_queue (user_id, status, matched_room_id)
  values (v_user_id, 'matched', v_room.id)
  returning * into v_queue;

  return jsonb_build_object(
    'status', 'matched',
    'room_id', v_room.id,
    'room_code', v_room.room_code,
    'queue_id', v_queue.id,
    'solo', false
  );
end;
$$;
