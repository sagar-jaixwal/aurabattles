-- Match finalization (ARCHITECTURE.md §5.24 / §5.25)
-- Authoritative winner outcome lives on rooms.winner_outcome.

alter table public.rooms
  add column if not exists winner_outcome text
  check (
    winner_outcome is null
    or winner_outcome in ('player_1', 'player_2', 'draw')
  );

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;
end $$;

create or replace function public.finalize_match(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_metrics public.vote_metrics%rowtype;
  v_outcome text;
  v_winner_player_id uuid;
  v_payload jsonb;
  v_p1 integer := 0;
  v_p2 integer := 0;
  v_total integer := 0;
  v_p1_pct numeric(5, 2) := 0;
  v_p2_pct numeric(5, 2) := 0;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized'
      using errcode = '42501';
  end if;

  select *
  into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'Room not found'
      using errcode = 'P0002';
  end if;

  -- Ensure metrics row exists for consistent reads.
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

  -- Idempotent: already finished → return stored authoritative result.
  if v_room.status = 'finished' then
    v_outcome := coalesce(v_room.winner_outcome, 'draw');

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
      'finalized', false
    );

    return v_payload;
  end if;

  if v_room.status is distinct from 'active' then
    raise exception 'Match cannot be finalized'
      using errcode = 'P0001';
  end if;

  if v_room.ends_at is null or v_room.ends_at > now() then
    raise exception 'Match has not ended'
      using errcode = 'P0001';
  end if;

  -- Authoritative winner determination (single place).
  if v_p1 > v_p2 then
    v_outcome := 'player_1';
  elsif v_p2 > v_p1 then
    v_outcome := 'player_2';
  else
    v_outcome := 'draw';
  end if;

  v_winner_player_id := null;
  if v_outcome = 'player_1' then
    select id
    into v_winner_player_id
    from public.room_players
    where room_id = p_room_id
      and player_slot = 1;
  elsif v_outcome = 'player_2' then
    select id
    into v_winner_player_id
    from public.room_players
    where room_id = p_room_id
      and player_slot = 2;
  end if;

  update public.rooms
  set
    status = 'finished',
    finished_at = now(),
    winner_outcome = v_outcome,
    winner_player_id = v_winner_player_id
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
    'finalized', true
  );

  -- Best-effort realtime broadcast for room subscribers.
  begin
    perform realtime.send(
      v_payload || jsonb_build_object('event', 'match_finished'),
      'match_finished',
      'room:' || v_room.room_code,
      false
    );
  exception
    when others then
      -- Rooms postgres_changes still notify listeners if publication is enabled.
      null;
  end;

  return v_payload;
end;
$$;

revoke all on function public.finalize_match(uuid) from public;
grant execute on function public.finalize_match(uuid) to authenticated;
