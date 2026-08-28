-- Atomic vote submission (ARCHITECTURE.md §2.8 / §5.21)

create or replace function public.submit_vote(
  p_room_id uuid,
  p_voter_id uuid,
  p_player_slot smallint
)
returns public.vote_metrics
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.vote_metrics;
  v_voter_id uuid;
begin
  -- Prefer the authenticated JWT subject; never allow voting as another user.
  v_voter_id := auth.uid();

  if v_voter_id is null then
    raise exception 'Unauthorized'
      using errcode = '42501';
  end if;

  if p_voter_id is distinct from v_voter_id then
    raise exception 'Forbidden'
      using errcode = '42501';
  end if;

  if p_player_slot is distinct from 1 and p_player_slot is distinct from 2 then
    raise exception 'Invalid player slot'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.rooms
    where id = p_room_id
      and status = 'active'
      and ends_at is not null
      and ends_at > now()
  ) then
    raise exception 'Voting is closed'
      using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.room_players
    where room_id = p_room_id
      and user_id = v_voter_id
  ) then
    raise exception 'Players cannot vote'
      using errcode = 'P0001';
  end if;

  begin
    insert into public.votes (
      room_id,
      voter_id,
      player_slot
    )
    values (
      p_room_id,
      v_voter_id,
      p_player_slot
    );
  exception
    when unique_violation then
      raise exception 'Already voted'
        using errcode = '23505';
  end;

  insert into public.vote_metrics (room_id)
  values (p_room_id)
  on conflict (room_id) do nothing;

  update public.vote_metrics
  set
    player_1_votes =
      player_1_votes + case when p_player_slot = 1 then 1 else 0 end,
    player_2_votes =
      player_2_votes + case when p_player_slot = 2 then 1 else 0 end,
    total_votes = total_votes + 1,
    updated_at = now()
  where room_id = p_room_id;

  update public.vote_metrics
  set
    player_1_percentage =
      case
        when total_votes = 0 then 0
        else round((player_1_votes::numeric / total_votes) * 100, 2)
      end,
    player_2_percentage =
      case
        when total_votes = 0 then 0
        else round((player_2_votes::numeric / total_votes) * 100, 2)
      end
  where room_id = p_room_id;

  select *
  into result
  from public.vote_metrics
  where room_id = p_room_id;

  return result;
end;
$$;

revoke all on function public.submit_vote(uuid, uuid, smallint) from public;
grant execute on function public.submit_vote(uuid, uuid, smallint) to authenticated;
