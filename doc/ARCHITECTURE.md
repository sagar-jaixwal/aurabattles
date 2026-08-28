# 1v1 Video Match Web Application
## Technical Development Guide & Architecture Specification

**Stack:** Next.js App Router + Tailwind CSS + Supabase + Agora Web SDK

This document defines the recommended architecture, database model, Agora channel strategy, Next.js project structure, and staged implementation plan for a mobile-first 1v1 video match application.

### Core responsibilities

| Technology | Responsibility |
|---|---|
| Next.js | UI, routing, client/server application logic, API routes |
| Tailwind CSS | Mobile-first responsive UI |
| Supabase PostgreSQL | Persistent match, queue, vote, and result data |
| Supabase Auth | User authentication/session |
| Supabase Realtime | Low-latency synchronization of voting and match events |
| Agora RTC | Real-time webcam/audio transport |
| React client state | Ephemeral UI state, timers, Agora tracks, local vote selection |

**Architecture rule:** Do not use Supabase Realtime to transport video, and do not use Agora as the persistence layer for votes or match state.

---

# 1. ARCHITECTURE & LIFECYCLE

## 1.1 High-level architecture

```text
                         ┌─────────────────────────┐
                         │       NEXT.JS APP       │
                         │                         │
                         │  App Router / UI        │
                         │  Match pages            │
                         │  Client Components      │
                         │  API / Server Actions   │
                         └────────────┬────────────┘
                                      │
                    ┌─────────────────┼─────────────────┐
                    │                 │                 │
                    ▼                 ▼                 ▼
           ┌────────────────┐ ┌───────────────┐ ┌─────────────────┐
           │    SUPABASE    │ │    AGORA RTC  │ │ Browser State   │
           │                │ │               │ │                 │
           │ PostgreSQL     │ │ Video/Audio   │ │ Countdown       │
           │ Auth           │ │ Channels      │ │ Local selection │
           │ Realtime       │ │ Remote tracks │ │ Connection UI   │
           └────────────────┘ └───────────────┘ └─────────────────┘
```

### Responsibility boundaries

```text
VIDEO
Player camera
    ↓
Agora RTC
    ↓
Spectator browsers

VOTING
Spectator taps vote
    ↓
Next.js/API
    ↓
PostgreSQL
    ↓
Supabase Realtime
    ↓
All spectators update vote bars
```

---

## 1.2 Match lifecycle

Use a strict state machine:

```text
WAITING
   │
   │ 2 players found
   ▼
READY
   │
   │ both players connected
   ▼
ACTIVE
   │
   │ timer reaches 0
   ▼
FINISHED
```

Recommended room states:

```text
waiting
ready
active
finished
cancelled
```

You can initially omit `ready`, but keeping it makes player connection/initialization safer.

---

## 1.3 WAITING state

A user enters matchmaking:

```text
User opens app
      ↓
POST /api/matchmaking/join
      ↓
Add user to queue
      ↓
Find another waiting user
      ↓
Create match/room
      ↓
Assign player_1 / player_2
      ↓
Room status = waiting
```

Example:

```text
Room: RM_8F3A2
Player 1: user_101
Player 2: user_205
Status: waiting
```

Lobby UI:

```text
Searching for opponent...

████████████░░░░░░

Cancel
```

---

## 1.4 READY state

Once both players are assigned:

```text
room.status = ready
```

Each player loads:

```text
/match/[roomId]
```

The match page:

1. Fetches room information.
2. Gets an Agora token.
3. Initializes the Agora client.
4. Requests camera/microphone permission.
5. Joins the Agora channel.
6. Publishes local video/audio.
7. Signals readiness.

Example:

```text
Player 1
  └── Agora joined
      └── Camera published
          └── ready = true

Player 2
  └── Agora joined
      └── Camera published
          └── ready = true
```

When both players are ready:

```text
room.status = active
room.started_at = NOW()
room.ends_at = NOW() + match_duration
```

The server/database timestamp is authoritative for the match duration.

---

## 1.5 ACTIVE state

During the match:

```text
PLAYER 1 CAMERA
       │
       ▼
     AGORA
       ▲
       │
PLAYER 2 CAMERA
```

Spectators join the same Agora channel:

```text
                 AGORA CHANNEL
                      │
        ┌─────────────┼─────────────┐
        │             │             │
        ▼             ▼             ▼
     Player 1      Player 2      Spectator
```

Mobile UI example:

```text
┌──────────────────────────────┐
│          00:24               │
├──────────────────────────────┤
│                              │
│         PLAYER 1             │
│                              │
│          CAMERA              │
│                              │
├──────────────────────────────┤
│                              │
│         PLAYER 2             │
│                              │
│          CAMERA              │
│                              │
├──────────────────────────────┤
│    [ VOTE PLAYER 1 ]         │
│    [ VOTE PLAYER 2 ]         │
│                              │
│  P1 ███████████░░  58%       │
│  P2 ████████░░░░░  42%       │
└──────────────────────────────┘
```

Desktop can switch to a side-by-side layout:

```text
┌───────────────────────────────────┐
│                                   │
│      PLAYER 1   │   PLAYER 2      │
│       CAMERA    │    CAMERA       │
│                 │                 │
└───────────────────────────────────┘
```

---

## 1.6 Voting lifecycle

When a spectator taps Player 1:

```text
tapVote("player_1")
        ↓
Check local vote state
        ↓
POST /api/matches/:roomId/vote
        ↓
Validate:
  - room exists
  - room is active
  - user isn't player
  - vote window is open
  - user hasn't already voted
        ↓
Insert vote
        ↓
Update aggregate metrics
        ↓
Broadcast updated metrics
        ↓
All spectators update vote UI
```

The browser should send only the requested choice:

```json
{
  "choice": "player_1"
}
```

Do not trust the browser for:

- vote percentage
- total votes
- winner
- match end
- match status

These are server/database concerns.

---

## 1.7 Supabase Realtime strategy

For the initial implementation, a compact `vote_metrics` state can be synchronized through Supabase Realtime.

For higher fan-out/scalability, prefer:

```text
PostgreSQL
   ↓
Database trigger / server logic
   ↓
Supabase Realtime Broadcast
   ↓
All spectators
```

Example payload:

```json
{
  "event": "vote_update",
  "room_id": "RM_8F3A2",
  "player_1_votes": 153,
  "player_2_votes": 121,
  "total_votes": 274,
  "player_1_percentage": 55.84,
  "player_2_percentage": 44.16
}
```

The spectator client should update only the voting portion of the UI when this event arrives.

---

## 1.8 FINISHED state

At the server-controlled end time:

```text
active
  ↓
finalize match
  ↓
calculate winner
  ↓
room.status = finished
  ↓
save finished_at
  ↓
broadcast match_finished
```

Example event:

```json
{
  "event": "match_finished",
  "winner": "player_1"
}
```

Result screen:

```text
┌──────────────────────────────┐
│                              │
│        PLAYER 1 WINS         │
│                              │
│          🏆 58%              │
│                              │
│          vs 42%              │
│                              │
│        [ Play Again ]        │
│        [ Exit ]              │
└──────────────────────────────┘
```

---

## 1.9 Source of truth

| Data | Source of Truth |
|---|---|
| Video/audio | Agora |
| Camera/mic state | Agora/client |
| Match status | PostgreSQL/server |
| Match start/end | PostgreSQL/server |
| Individual votes | PostgreSQL |
| Vote totals | PostgreSQL |
| Realtime notification | Supabase Realtime |
| Countdown display | Client calculated from server `ends_at` |
| Local selected vote | React state |
| Player presence | Supabase Presence or application state |

---

# 2. DATABASE SETUP

## 2.1 Core schema

Recommended tables:

```text
profiles
match_queue
rooms
room_players
votes
vote_metrics
```

Relationships:

```text
auth.users
    │
    ▼
profiles
    │
    ├──────────────┐
    ▼              ▼
match_queue      room_players
                     │
                     ▼
                   rooms
                  /     \
                 ▼       ▼
              votes   vote_metrics
```

---

## 2.2 `profiles`

```sql
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);
```

---

## 2.3 `match_queue`

Tracks users waiting for an opponent.

```sql
create table public.match_queue (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null references public.profiles(id) on delete cascade,

  status text not null default 'waiting'
    check (status in ('waiting', 'matched', 'cancelled')),

  joined_at timestamptz not null default now(),

  matched_room_id uuid null
);

create index idx_match_queue_waiting
on public.match_queue (status, joined_at);
```

---

## 2.4 `rooms`

The central match entity.

```sql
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

  winner_player_id uuid null,

  created_at timestamptz not null default now()
);
```

Example:

```text
id:
550e8400-e29b-41d4-a716-446655440000

room_code:
RM_7H29KD

status:
active

duration:
60

started_at:
2026-08-28 08:30:00+00

ends_at:
2026-08-28 08:31:00+00
```

---

## 2.5 `room_players`

Use a separate player table rather than putting `player1_id` and `player2_id` directly on `rooms`.

```sql
create table public.room_players (
  id uuid primary key default gen_random_uuid(),

  room_id uuid not null
    references public.rooms(id)
    on delete cascade,

  user_id uuid not null
    references public.profiles(id)
    on delete cascade,

  player_slot smallint not null
    check (player_slot in (1, 2)),

  agora_uid bigint null,

  is_ready boolean not null default false,

  joined_at timestamptz not null default now(),

  unique(room_id, player_slot),
  unique(room_id, user_id)
);
```

Example:

```text
room_code     player_slot   user
------------------------------------
RM_A123       1             user-A
RM_A123       2             user-B
```

---

## 2.6 `votes`

A spectator gets one vote per match.

```sql
create table public.votes (
  id uuid primary key default gen_random_uuid(),

  room_id uuid not null
    references public.rooms(id)
    on delete cascade,

  voter_id uuid not null
    references public.profiles(id)
    on delete cascade,

  player_slot smallint not null
    check (player_slot in (1, 2)),

  created_at timestamptz not null default now(),

  unique(room_id, voter_id)
);
```

The constraint below is intentionally important:

```sql
unique(room_id, voter_id)
```

It prevents duplicate votes even if a client attempts to bypass the UI.

---

## 2.7 `vote_metrics`

Stores the current aggregate voting state.

```sql
create table public.vote_metrics (
  room_id uuid primary key
    references public.rooms(id)
    on delete cascade,

  player_1_votes integer not null default 0,
  player_2_votes integer not null default 0,

  total_votes integer not null default 0,

  player_1_percentage numeric(5,2) not null default 0,
  player_2_percentage numeric(5,2) not null default 0,

  updated_at timestamptz not null default now()
);
```

Example:

```text
room_id             RM_A123
player_1_votes      104
player_2_votes      81
total_votes         185
player_1_percentage 56.22
player_2_percentage 43.78
```

---

## 2.8 Atomic vote submission

Voting should be performed atomically.

Recommended sequence:

```text
BEGIN

Validate room is active
Validate voter is not a player
Validate voting deadline
Insert vote
Update vote metrics

COMMIT

Broadcast updated metrics
```

A PostgreSQL function/RPC is a good fit.

Example:

```sql
create or replace function submit_vote(
  p_room_id uuid,
  p_voter_id uuid,
  p_player_slot smallint
)
returns public.vote_metrics
language plpgsql
security definer
as $$
declare
  result public.vote_metrics;
begin

  if not exists (
    select 1
    from public.rooms
    where id = p_room_id
      and status = 'active'
      and ends_at > now()
  ) then
    raise exception 'Voting is closed';
  end if;

  if exists (
    select 1
    from public.room_players
    where room_id = p_room_id
      and user_id = p_voter_id
  ) then
    raise exception 'Players cannot vote';
  end if;

  insert into public.votes (
    room_id,
    voter_id,
    player_slot
  )
  values (
    p_room_id,
    p_voter_id,
    p_player_slot
  );

  insert into public.vote_metrics (
    room_id
  )
  values (
    p_room_id
  )
  on conflict (room_id) do nothing;

  update public.vote_metrics
  set
    player_1_votes =
      player_1_votes +
      case when p_player_slot = 1 then 1 else 0 end,

    player_2_votes =
      player_2_votes +
      case when p_player_slot = 2 then 1 else 0 end,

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
```

In production, combine this with appropriate Supabase RLS policies and authentication checks.

---

## 2.9 Recommended indexes

```sql
create index idx_rooms_status
on public.rooms(status);

create index idx_room_players_room
on public.room_players(room_id);

create index idx_room_players_user
on public.room_players(user_id);

create index idx_votes_room
on public.votes(room_id);

create index idx_votes_room_player
on public.votes(room_id, player_slot);
```

---

# 3. VIDEO CHANNELS

## 3.1 Deterministic Room ID → Agora channel

Use a deterministic mapping:

```text
Room ID / Room Code
        ↓
Agora Channel
```

Recommended:

```text
RM_7H29KD
    ↓
match_RM_7H29KD
```

This keeps routing predictable across players and spectators.

---

## 3.2 Channel utility

Create:

```text
src/lib/agora/channel.ts
```

```ts
export function getAgoraChannel(roomCode: string) {
  return `match_${roomCode}`;
}
```

Usage:

```ts
const channel = getAgoraChannel(room.room_code);
```

Example:

```text
room_code = RM_A812KD

Agora channel:
match_RM_A812KD
```

---

## 3.3 All participants join the same channel

```text
Player 1
   └── match_RM_A812KD

Player 2
   └── match_RM_A812KD

Spectator
   └── match_RM_A812KD
```

Therefore all clients automatically share the same RTC session.

---

## 3.4 Agora UID strategy

Use numeric Agora UIDs.

Example:

```text
Player 1 → 10001
Player 2 → 10002
Spectator → 20045
```

Store player Agora UIDs in:

```text
room_players.agora_uid
```

Spectator UIDs can be session-specific.

Do not make the UI responsible for deciding another user's Agora UID.

---

## 3.5 Player publishing

Conceptual client initialization:

```ts
const client = AgoraRTC.createClient({
  mode: "live",
  codec: "vp8",
});
```

For the one-to-many spectator architecture:

```text
Player:
client.setClientRole("host")

Spectator:
client.setClientRole("audience")
```

Player flow:

```text
join
↓
create camera track
↓
create microphone track
↓
publish
```

Spectator flow:

```text
join
↓
listen user-published
↓
subscribe to remote video
↓
render Player 1 + Player 2
```

All Agora operations belong in client-side code because browser media APIs are not available in server components.

---

## 3.6 Do not initialize Agora globally

Avoid putting Agora initialization inside:

```text
app/layout.tsx
```

Instead use:

```text
useAgora()
```

inside the actual match experience.

For example:

```text
useAgora.ts
MatchScreen.tsx
PlayerVideo.tsx
```

This prevents Agora from initializing on routes that do not need video.

---

## 3.7 Agora token security

Never expose the Agora App Certificate to the browser.

Client-safe variable:

```env
NEXT_PUBLIC_AGORA_APP_ID=
```

Server-only secret:

```env
AGORA_APP_CERTIFICATE=
```

Token flow:

```text
Browser
   ↓
GET /api/agora/token?room=RM_A123
   ↓
Next.js server
   ↓
Generate short-lived Agora token
   ↓
Browser
```

Example response:

```json
{
  "appId": "...",
  "channel": "match_RM_A123",
  "token": "...",
  "uid": 10002
}
```

---

# 4. NEXT.JS DIRECTORY TREE

Use the Next.js App Router with clear separation between views, state, hooks, infrastructure, and UI.

```text
src/
│
├── app/
│   │
│   ├── layout.tsx
│   ├── globals.css
│   ├── page.tsx
│   │
│   ├── (auth)/
│   │   ├── login/
│   │   │   └── page.tsx
│   │   └── signup/
│   │       └── page.tsx
│   │
│   ├── lobby/
│   │   └── page.tsx
│   │
│   ├── match/
│   │   └── [roomId]/
│   │       ├── page.tsx
│   │       ├── loading.tsx
│   │       └── error.tsx
│   │
│   ├── results/
│   │   └── [roomId]/
│   │       └── page.tsx
│   │
│   └── api/
│       │
│       ├── matchmaking/
│       │   ├── join/
│       │   │   └── route.ts
│       │   ├── leave/
│       │   │   └── route.ts
│       │   └── status/
│       │       └── route.ts
│       │
│       ├── agora/
│       │   └── token/
│       │       └── route.ts
│       │
│       ├── matches/
│       │   └── [roomId]/
│       │       ├── route.ts
│       │       └── vote/
│       │           └── route.ts
│       │
│       └── health/
│           └── route.ts
│
├── components/
│   │
│   ├── layout/
│   │   ├── MobileShell.tsx
│   │   ├── AppHeader.tsx
│   │   └── BottomNav.tsx
│   │
│   ├── match/
│   │   ├── MatchScreen.tsx
│   │   ├── MatchHeader.tsx
│   │   ├── MatchTimer.tsx
│   │   ├── SplitScreen.tsx
│   │   ├── PlayerVideo.tsx
│   │   ├── PlayerInfo.tsx
│   │   ├── VoteControls.tsx
│   │   ├── VoteBars.tsx
│   │   ├── ConnectionState.tsx
│   │   └── MatchResult.tsx
│   │
│   ├── lobby/
│   │   ├── LobbyScreen.tsx
│   │   ├── QueueStatus.tsx
│   │   └── SearchingAnimation.tsx
│   │
│   └── ui/
│       ├── Button.tsx
│       ├── Modal.tsx
│       ├── Spinner.tsx
│       └── Toast.tsx
│
├── providers/
│   ├── SupabaseProvider.tsx
│   ├── MatchProvider.tsx
│   └── AppProviders.tsx
│
├── hooks/
│   ├── useAuth.ts
│   ├── useMatch.ts
│   ├── useMatchmaking.ts
│   ├── useAgora.ts
│   ├── useAgoraToken.ts
│   ├── useVote.ts
│   ├── useVoteRealtime.ts
│   └── useMatchTimer.ts
│
├── lib/
│   │
│   ├── supabase/
│   │   ├── client.ts
│   │   ├── server.ts
│   │   └── middleware.ts
│   │
│   ├── agora/
│   │   ├── client.ts
│   │   ├── token.ts
│   │   └── channel.ts
│   │
│   ├── matchmaking/
│   │   └── queue.ts
│   │
│   ├── realtime/
│   │   └── channels.ts
│   │
│   └── utils/
│       ├── room.ts
│       ├── timer.ts
│       └── validation.ts
│
├── types/
│   ├── database.ts
│   ├── match.ts
│   ├── agora.ts
│   └── voting.ts
│
└── config/
    ├── app.ts
    ├── agora.ts
    └── routes.ts
```

---

## 4.1 Layer responsibilities

### `app/`

Routing and route-level composition:

```text
page.tsx
layout.tsx
loading.tsx
error.tsx
route.ts
```

### `components/`

Presentational UI.

Example:

```text
VoteBars.tsx
```

should receive vote metrics as props rather than fetching Supabase data itself.

### `hooks/`

Client behavior and subscriptions.

`useAgora.ts` should own:

```text
Agora initialization
join
leave
publish
subscribe
cleanup
```

`useVoteRealtime.ts` should own:

```text
Supabase channel
subscribe
receive updates
cleanup
```

### `providers/`

Global or match-scoped application context.

Keep providers small and focused. Avoid putting all state into one oversized provider.

---

## 4.2 Client/server boundary

Server-side responsibilities:

```text
page.tsx
API routes
Supabase server client
Agora token generation
secure database operations
```

Client-side responsibilities:

```text
MatchScreen
Agora
camera
microphone
timer UI
vote interaction
Realtime subscriptions
```

Files using browser APIs should use:

```tsx
"use client";
```

Typical client components:

```text
useAgora.ts
MatchScreen.tsx
PlayerVideo.tsx
VoteControls.tsx
MatchTimer.tsx
```

---

# 5. GRADUAL DEVELOPMENT STEPS

# Milestone 1 — Environment + Supabase + Responsive Shell

## Goal

Get the project foundation working before introducing matchmaking or video.

### 5.1 Create project

```bash
npx create-next-app@latest 1v1-match
```

Recommended:

```text
TypeScript        Yes
ESLint            Yes
Tailwind          Yes
App Router        Yes
src/ directory    Yes
```

Install dependencies:

```bash
npm install @supabase/supabase-js
npm install agora-rtc-sdk-ng
```

---

## 5.2 Environment files

`.env.local`

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

NEXT_PUBLIC_AGORA_APP_ID=

AGORA_APP_CERTIFICATE=
```

Never expose:

```text
AGORA_APP_CERTIFICATE
```

with a `NEXT_PUBLIC_*` prefix.

---

## 5.3 Supabase clients

Create:

```text
src/lib/supabase/client.ts
src/lib/supabase/server.ts
```

Client example:

```ts
import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
```

For production authentication, use the appropriate Supabase browser/server client pattern for your Next.js deployment.

---

## 5.4 Create the database

Run the SQL schema from Section 2.

Verify:

```text
profiles
match_queue
rooms
room_players
votes
vote_metrics
```

Basic validation:

```text
Create room
Insert users
Assign players
Insert vote
Update metrics
```

---

## 5.5 Root responsive layout

Build mobile-first.

Target sequence:

```text
Mobile
↓
Tablet
↓
Desktop
```

Example mobile shell:

```text
┌───────────────┐
│ Header        │
├───────────────┤
│               │
│ Main content  │
│               │
├───────────────┤
│ Bottom Nav    │
└───────────────┘
```

Start with a ~375px mobile viewport and progressively enhance the layout.

Do not build a desktop-first UI and merely shrink it down.

---

## 5.6 Milestone 1 acceptance criteria

```text
✅ Next.js runs locally
✅ Supabase connection works
✅ Database reads/writes work
✅ Responsive lobby exists
✅ Match placeholder exists
✅ Results placeholder exists
```

No Agora yet.

No matchmaking yet.

No realtime voting yet.

---

# Milestone 2 — Matchmaking + Queue + Waiting Lobby

## Goal

Two users should automatically become one match.

### 5.7 Matchmaking flow

```text
USER A
  │
  ▼
join queue
  │
  ▼
WAITING

USER B
  │
  ▼
join queue
  │
  ▼
MATCH FOUND
```

Endpoint:

```text
POST /api/matchmaking/join
```

Algorithm:

```text
1. Check whether user is already in an active match.
2. Check whether user is already queued.
3. Find the oldest waiting queue user.
4. Ignore the current user.
5. If no opponent:
      insert current user as waiting.
6. Otherwise:
      create room
      insert player 1
      insert player 2
      mark queue entries matched
      return room code
```

---

## 5.8 Prevent matchmaking race conditions

This is critical.

Two users can hit `/join` at the same time. Avoid unsafe logic such as:

```text
SELECT waiting user
then later
INSERT match
```

Use a PostgreSQL transaction/RPC with row locking or an atomic queue-claim approach.

Conceptually:

```text
BEGIN

Lock oldest waiting queue row

Claim opponent

Create room

Assign both players

Mark queue entries matched

COMMIT
```

---

## 5.9 Lobby state

Recommended UI state:

```text
LOBBY
 │
 ├── searching
 │
 ├── opponent_found
 │
 ├── connecting
 │
 └── redirect_to_match
```

Example hook:

```ts
const { status, roomId } = useMatchmaking();
```

When matched:

```ts
status === "matched"
```

navigate to:

```text
/match/[roomId]
```

---

## 5.10 Milestone 2 acceptance criteria

```text
✅ User can enter queue
✅ User can cancel queue
✅ Two users can be paired
✅ Duplicate queue entries are prevented
✅ Room is created
✅ Players are assigned slot 1/2
✅ Match page receives roomId
```

Still use fake player rectangles.

---

# Milestone 3 — Live Split-Screen + Agora

## Goal

Two real webcams appear simultaneously, and spectators can watch both players.

### 5.11 Install SDK

```bash
npm install agora-rtc-sdk-ng
```

Create:

```text
src/lib/agora/client.ts
```

Conceptual client:

```ts
import AgoraRTC from "agora-rtc-sdk-ng";

export function createAgoraClient() {
  return AgoraRTC.createClient({
    mode: "live",
    codec: "vp8",
  });
}
```

---

## 5.12 `useAgora` responsibilities

Create:

```text
src/hooks/useAgora.ts
```

Responsibilities:

```text
initialize
↓
request token
↓
join channel
↓
create local tracks
↓
publish
↓
listen for remote users
↓
subscribe
↓
cleanup
```

Suggested API:

```ts
interface UseAgoraOptions {
  roomCode: string;
  role: "player" | "spectator";
  playerSlot?: 1 | 2;
}
```

Possible return shape:

```ts
{
  localVideoTrack,
  remoteUsers,
  connectionState,
  join,
  leave,
  muteAudio,
  toggleCamera
}
```

---

## 5.13 Player flow

```text
Match page
    ↓
fetch room
    ↓
fetch Agora token
    ↓
create Agora client
    ↓
join channel
    ↓
camera track
    ↓
microphone track
    ↓
publish
    ↓
set player ready
```

---

## 5.14 Spectator flow

```text
Match page
    ↓
fetch room
    ↓
fetch spectator token
    ↓
join channel
    ↓
set audience role
    ↓
receive user-published
    ↓
subscribe video
    ↓
render Player 1 + Player 2
```

---

## 5.15 Split-screen component

Example composition:

```tsx
<SplitScreen>
  <PlayerVideo playerSlot={1} />
  <PlayerVideo playerSlot={2} />
</SplitScreen>
```

Mobile:

```text
┌─────────────┐
│ Player 1    │
│             │
├─────────────┤
│ Player 2    │
│             │
└─────────────┘
```

Desktop:

```text
┌─────────────────────────┐
│          │              │
│ Player 1 │   Player 2   │
│          │              │
│          │              │
└─────────────────────────┘
```

Use responsive CSS rather than maintaining separate desktop/mobile markup.

Suggested Tailwind direction:

```text
grid
grid-cols-1
md:grid-cols-2
```

---

## 5.16 Media cleanup

When leaving the match:

```text
unpublish
↓
stop local tracks
↓
close tracks
↓
leave channel
↓
clear local state
```

This is especially important on mobile so the camera is not left running after navigation.

---

## 5.17 Milestone 3 acceptance criteria

```text
✅ Player 1 camera visible
✅ Player 2 camera visible
✅ Spectator sees both players
✅ Mobile split-screen works
✅ Desktop split-screen works
✅ Camera permissions handled
✅ Agora disconnect/reconnect handled
✅ Media cleanup works
```

At this point the application has a real 1v1 live-video experience without voting.

---

# Milestone 4 — Voting + Timer + Results

## Goal

Add synchronized live voting, authoritative match timing, and the final results experience.

---

## 5.18 Local countdown architecture

Do not update the database every second.

Avoid:

```text
UPDATE rooms SET remaining_seconds = 59
UPDATE rooms SET remaining_seconds = 58
UPDATE rooms SET remaining_seconds = 57
```

Instead persist:

```text
started_at
ends_at
```

Then calculate the display value locally:

```ts
remainingMs = Math.max(
  0,
  new Date(endsAt).getTime() - Date.now()
);
```

This avoids unnecessary database traffic.

The client timer is for display only. The server remains authoritative.

---

## 5.19 Timer hook

Create:

```text
src/hooks/useMatchTimer.ts
```

Suggested API:

```ts
useMatchTimer(endsAt)
```

Returns:

```ts
{
  remainingMs,
  remainingSeconds,
  isFinished
}
```

Conceptual implementation:

```ts
useEffect(() => {
  const interval = setInterval(() => {
    setRemaining(
      Math.max(
        0,
        new Date(endsAt).getTime() - Date.now()
      )
    );
  }, 250);

  return () => clearInterval(interval);
}, [endsAt]);
```

---

## 5.20 Voting UI

Example:

```text
┌─────────────────────────┐
│        00:24            │
├─────────────────────────┤
│                         │
│         VIDEO           │
│                         │
├─────────────────────────┤
│ Player 1       Player 2 │
│ █████████░     █████░░  │
│ 63%             37%     │
├─────────────────────────┤
│ [ VOTE PLAYER 1 ]       │
│ [ VOTE PLAYER 2 ]       │
└─────────────────────────┘
```

---

## 5.21 Vote request

Endpoint:

```text
POST /api/matches/RM_A123/vote
```

Body:

```json
{
  "playerSlot": 1
}
```

Backend sequence:

```text
Authenticate user
      ↓
Check room
      ↓
Check room is active
      ↓
Check time has not expired
      ↓
Check user is not a player
      ↓
Check no previous vote
      ↓
Insert vote
      ↓
Update metrics
      ↓
Broadcast
```

---

## 5.22 Realtime room channel

Use a room-specific topic:

```text
room:RM_A123
```

Suggested events:

```text
vote_update
match_started
match_finished
player_joined
player_left
```

Example:

```json
{
  "event": "vote_update",
  "payload": {
    "player1": 63,
    "player2": 37,
    "total": 500
  }
}
```

---

## 5.23 Local vote state

Client-side state:

```ts
const [selectedVote, setSelectedVote] =
  useState<1 | 2 | null>(null);
```

This is only UI state.

After the backend accepts a vote:

```ts
setSelectedVote(1);
```

Possible UI:

```text
You voted for Player 1
```

The selected client value never becomes the official vote result.

---

## 5.24 Match end

When the client countdown reaches zero:

```text
remainingSeconds === 0
```

Stop accepting votes in the UI immediately.

At the same time, the server finalizes the match:

```text
active
 ↓
final aggregation
 ↓
determine winner
 ↓
finished
```

Winner logic:

```text
player1_votes > player2_votes
    → player 1

player2_votes > player1_votes
    → player 2

equal
    → draw
```

Recommended result states:

```text
player_1
player_2
draw
```

Do not force one player to win a tie.

---

## 5.25 Result payload

Example:

```json
{
  "roomId": "RM_A123",
  "status": "finished",
  "winner": 1,
  "player1Votes": 630,
  "player2Votes": 420,
  "player1Percentage": 60,
  "player2Percentage": 40
}
```

Then render:

```text
<MatchResult />
```

Example:

```text
🏆 PLAYER 1 WINS

60%       40%

630       420

[Play Again]
```

---

# FINAL RUNTIME ARCHITECTURE

```text
                       ┌───────────────────────┐
                       │      NEXT.JS APP      │
                       │                       │
                       │ App Router            │
                       │ Match UI              │
                       │ API routes            │
                       └───────────┬───────────┘
                                   │
             ┌─────────────────────┼─────────────────────┐
             │                     │                     │
             ▼                     ▼                     ▼
       ┌───────────┐         ┌────────────┐        ┌────────────┐
       │ Supabase  │         │   Agora    │        │ React      │
       │           │         │            │        │ State      │
       │ PostgreSQL│         │ RTC Video  │        │            │
       │ Auth      │         │ Camera     │        │ Timer      │
       │ Realtime  │         │ Microphone │        │ UI state   │
       └─────┬─────┘         └──────┬─────┘        └────────────┘
             │                      │
             │                      │
      ┌──────┴───────┐        ┌─────┴──────┐
      │              │        │            │
      ▼              ▼        ▼            ▼
  Match State      Voting   Player 1     Player 2
  Queue            Events    Camera       Camera
  Results
```

# RECOMMENDED IMPLEMENTATION ORDER

Do not mix all four milestones at the beginning.

Build in this dependency order:

```text
DATABASE
   ↓
MATCHMAKING
   ↓
ROOM ROUTING
   ↓
AGORA VIDEO
   ↓
VOTING
   ↓
REALTIME
   ↓
TIMER
   ↓
RESULTS
```

The central architecture principle is:

```text
             SERVER / DATABASE
                    │
              Match authority
                    │
        ┌───────────┴────────────┐
        │                        │
     Agora RTC             Supabase Realtime
        │                        │
     video/audio             state/events
        │                        │
        └───────────┬────────────┘
                    ▼
               NEXT.JS UI
```

This keeps media transport, authoritative game state, persistence, and UI state separated and makes the system easier to debug and scale.
