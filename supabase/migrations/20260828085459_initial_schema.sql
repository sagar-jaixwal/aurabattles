-- Initial AuraBattles schema (ARCHITECTURE.md Section 2)
-- Tables: profiles, match_queue, rooms, room_players, votes, vote_metrics

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- rooms
-- ---------------------------------------------------------------------------
create table public.rooms (
  id uuid primary key default gen_random_uuid(),

  room_code text not null unique,

  status text not null default 'waiting'
    check (
      status in (
        'waiting',
        'ready',
        'active',
        'finished',
        'cancelled'
      )
    ),

  duration_seconds integer not null default 60,

  started_at timestamptz null,
  ends_at timestamptz null,
  finished_at timestamptz null,

  -- FK to room_players added below after that table exists
  winner_player_id uuid null,

  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- match_queue
-- ---------------------------------------------------------------------------
create table public.match_queue (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null references public.profiles (id) on delete cascade,

  status text not null default 'waiting'
    check (status in ('waiting', 'matched', 'cancelled')),

  joined_at timestamptz not null default now(),

  matched_room_id uuid null references public.rooms (id) on delete set null
);

create index idx_match_queue_waiting
  on public.match_queue (status, joined_at);

-- ---------------------------------------------------------------------------
-- room_players
-- ---------------------------------------------------------------------------
create table public.room_players (
  id uuid primary key default gen_random_uuid(),

  room_id uuid not null
    references public.rooms (id)
    on delete cascade,

  user_id uuid not null
    references public.profiles (id)
    on delete cascade,

  player_slot smallint not null
    check (player_slot in (1, 2)),

  agora_uid bigint null,

  is_ready boolean not null default false,

  joined_at timestamptz not null default now(),

  unique (room_id, player_slot),
  unique (room_id, user_id)
);

alter table public.rooms
  add constraint rooms_winner_player_id_fkey
  foreign key (winner_player_id)
  references public.room_players (id)
  on delete set null;

-- ---------------------------------------------------------------------------
-- votes
-- ---------------------------------------------------------------------------
create table public.votes (
  id uuid primary key default gen_random_uuid(),

  room_id uuid not null
    references public.rooms (id)
    on delete cascade,

  voter_id uuid not null
    references public.profiles (id)
    on delete cascade,

  player_slot smallint not null
    check (player_slot in (1, 2)),

  created_at timestamptz not null default now(),

  unique (room_id, voter_id)
);

-- ---------------------------------------------------------------------------
-- vote_metrics
-- ---------------------------------------------------------------------------
create table public.vote_metrics (
  room_id uuid primary key
    references public.rooms (id)
    on delete cascade,

  player_1_votes integer not null default 0,
  player_2_votes integer not null default 0,

  total_votes integer not null default 0,

  player_1_percentage numeric(5, 2) not null default 0,
  player_2_percentage numeric(5, 2) not null default 0,

  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- recommended indexes (ARCHITECTURE.md §2.9)
-- ---------------------------------------------------------------------------
create index idx_rooms_status
  on public.rooms (status);

create index idx_room_players_room
  on public.room_players (room_id);

create index idx_room_players_user
  on public.room_players (user_id);

create index idx_votes_room
  on public.votes (room_id);

create index idx_votes_room_player
  on public.votes (room_id, player_slot);
