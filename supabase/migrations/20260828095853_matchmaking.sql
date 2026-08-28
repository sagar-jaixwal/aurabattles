-- Profile bootstrap + atomic matchmaking (Milestone 2)
--
-- BEFORE RUNNING: execute supabase/scripts/00-bootstrap-public-schema.sql
-- SQL Editor role (bottom-right) MUST be "postgres".
--
-- NOTE: If tables already exist, you can skip this file and run only:
--   20260828160000_matchmaking_real_1v1.sql

grant usage on schema public to postgres, anon, authenticated, service_role;
grant create on schema public to postgres;

-- ---------------------------------------------------------------------------
-- Matchmaking RPC functions (run these first; auth trigger is optional below)
-- ---------------------------------------------------------------------------

create or replace function public.generate_room_code()
returns text
language plpgsql
as $$
declare
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := 'RM_';
  i integer;
begin
  for i in 1..6 loop
    result := result || substr(chars, 1 + floor(random() * length(chars))::int, 1);
  end loop;
  return result;
end;
$$;

/**
 * Atomic matchmaking join.
 * Returns jsonb: { status: 'waiting'|'matched', room_code?, room_id?, queue_id }
 */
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
  v_active_room_id uuid;
begin
  if v_user_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  -- Ensure profile exists.
  insert into public.profiles (id, display_name)
  values (v_user_id, 'Player')
  on conflict (id) do nothing;

  -- Already in an active/ready/waiting match as a player?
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
    return jsonb_build_object(
      'status', 'matched',
      'room_id', v_room.id,
      'room_code', v_room.room_code,
      'already_in_match', true
    );
  end if;

  -- Already waiting in queue?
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
    insert into public.match_queue (user_id, status)
    values (v_user_id, 'waiting')
    returning * into v_queue;

    return jsonb_build_object(
      'status', 'waiting',
      'queue_id', v_queue.id
    );
  end if;

  -- Create room + assign both players.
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
        60,
        now(),
        now() + interval '60 seconds'
      )
      returning * into v_room;
      exit;
    exception
      when unique_violation then
        -- retry code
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
    'already_in_match', false
  );
end;
$$;

create or replace function public.leave_matchmaking()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  update public.match_queue
  set status = 'cancelled'
  where user_id = v_user_id
    and status = 'waiting';

  return jsonb_build_object('status', 'cancelled');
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
      return jsonb_build_object(
        'status', 'matched',
        'room_id', v_room.id,
        'room_code', v_room.room_code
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
revoke all on function public.leave_matchmaking() from public;
revoke all on function public.matchmaking_status() from public;
grant execute on function public.join_matchmaking() to authenticated;
grant execute on function public.leave_matchmaking() to authenticated;
grant execute on function public.matchmaking_status() to authenticated;

-- ---------------------------------------------------------------------------
-- OPTIONAL: auto-create profile on signup (needs postgres role + auth access)
-- If this block fails, skip it — join_matchmaking() still creates profiles.
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1), 'Player')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, display_name)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'display_name', split_part(u.email, '@', 1), 'Player')
from auth.users u
on conflict (id) do nothing;
