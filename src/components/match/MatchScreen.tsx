"use client";

import { useEffect, useMemo, useRef } from "react";
import type { IAgoraRTCRemoteUser } from "agora-rtc-sdk-ng";

import { ConnectionState } from "@/components/match/ConnectionState";
import { MatchHeader } from "@/components/match/MatchHeader";
import { MatchResult } from "@/components/match/MatchResult";
import { MatchTimer } from "@/components/match/MatchTimer";
import { ShareMatchLink } from "@/components/match/ShareMatchLink";
import { PlayerVideo } from "@/components/match/PlayerVideo";
import { SplitScreen } from "@/components/match/SplitScreen";
import { VoteBars } from "@/components/match/VoteBars";
import { VoteControls } from "@/components/match/VoteControls";
import { useAgora } from "@/hooks/useAgora";
import { useAgoraToken } from "@/hooks/useAgoraToken";
import { useFinalizeMatch } from "@/hooks/useFinalizeMatch";
import { useMatchEndedRealtime } from "@/hooks/useMatchEndedRealtime";
import { useMatchPresence } from "@/hooks/useMatchPresence";
import { useMatchTimer } from "@/hooks/useMatchTimer";
import { useMemeReactionsRealtime } from "@/hooks/useMemeReactionsRealtime";
import { MemeSearchPanel } from "@/components/match/MemeSearchPanel";
import { SnapFilterPanel } from "@/components/match/SnapFilterPanel";
import { usePlayerExit } from "@/hooks/usePlayerExit";
import { useVote } from "@/hooks/useVote";
import { useVoteRealtime } from "@/hooks/useVoteRealtime";
import { PLAYER_AGORA_UID } from "@/lib/agora/uids";
import type { AgoraPlayerSlot, AgoraRole } from "@/types/agora";
import { matchResultToVoteMetrics } from "@/types/match";
import type { MatchPlayerNames } from "@/types/match-players";

type MatchRoomStatus =
  | "waiting"
  | "ready"
  | "active"
  | "finished"
  | "cancelled";

type MatchScreenProps = {
  roomId: string;
  roomCode: string;
  roomStatus: MatchRoomStatus;
  startedAt?: string | null;
  endsAt?: string | null;
  role: AgoraRole;
  playerSlot?: AgoraPlayerSlot;
  playerNames: MatchPlayerNames;
};

function findRemoteUser(
  remoteUsers: IAgoraRTCRemoteUser[],
  uid: number,
): IAgoraRTCRemoteUser | null {
  return remoteUsers.find((user) => Number(user.uid) === uid) ?? null;
}

export function MatchScreen({
  roomId,
  roomCode,
  roomStatus,
  startedAt = null,
  endsAt = null,
  role,
  playerSlot,
  playerNames,
}: MatchScreenProps) {
  const {
    display,
    isFinished: isDeadlinePassed,
    hasDeadline,
    hasStarted,
  } = useMatchTimer({ startedAt, endsAt });

  const {
    result: finalizedResult,
    isFinalizing,
    error: finalizeError,
    finalize,
    applyResult,
  } = useFinalizeMatch(roomCode);

  const leftAgoraRef = useRef(false);
  const finalizeRequestedRef = useRef(false);

  const isServerFinished =
    roomStatus === "finished" ||
    roomStatus === "cancelled" ||
    finalizedResult?.status === "finished" ||
    finalizedResult?.status === "cancelled";
  const isMatchFinished =
    Boolean(finalizedResult) ||
    isServerFinished ||
    isDeadlinePassed;
  const isVotingOpen =
    roomStatus === "active" &&
    !isDeadlinePassed &&
    !isServerFinished;
  const canSubmitVotes = role === "spectator" && isVotingOpen;

  const {
    credentials,
    isLoading: isTokenLoading,
    error: tokenError,
  } = useAgoraToken(roomCode, role);

  const {
    channel,
    connectionState,
    localVideoTrack,
    localAudioTrack,
    remoteUsers,
    isJoined,
    error: agoraError,
    join,
    publish,
    leaveFast,
    snapEnabled,
    snapLenses,
    activeSnapLensId,
    snapError,
    applySnapLens,
  } = useAgora({ roomCode, role, playerSlot });

  const { exitMatch } = usePlayerExit({
    roomCode,
    role,
    enabled: role === "player" && roomStatus === "active",
    onEnded: applyResult,
    onDisconnect: leaveFast,
  });

  useMatchEndedRealtime({
    roomId,
    roomCode,
    enabled: !isServerFinished,
    onEnded: applyResult,
  });

  const { viewerCount, spectatorCount } = useMatchPresence({
    roomId,
    roomCode,
    role,
    enabled: !isServerFinished,
    closeWhenNoPlayers: roomStatus === "active",
  });

  const { activeBySlot, publishReaction } = useMemeReactionsRealtime({
    roomCode,
    enabled: !isServerFinished && roomStatus === "active",
  });

  const {
    metrics: realtimeMetrics,
    isLoading: isMetricsLoading,
    error: realtimeError,
  } = useVoteRealtime({
    roomId,
    roomCode,
    enabled: !isServerFinished,
  });

  const {
    selectedVote,
    hasVoted,
    isSubmitting,
    isCheckingExisting,
    error: voteError,
    lastAcceptedMetrics,
    submitVote,
  } = useVote({
    roomId,
    roomCode,
    enabled: role === "spectator" && !isServerFinished,
  });

  const metrics =
    (finalizedResult
      ? matchResultToVoteMetrics(finalizedResult)
      : null) ??
    realtimeMetrics ??
    lastAcceptedMetrics;

  useEffect(() => {
    if (!credentials || isJoined || isServerFinished || isDeadlinePassed) {
      return;
    }

    let cancelled = false;

    async function connect() {
      try {
        await join(credentials!);
        if (cancelled || role !== "player") {
          return;
        }
        await publish();
      } catch {
        // Errors are surfaced via useAgora error state / ConnectionState.
      }
    }

    void connect();

    return () => {
      cancelled = true;
    };
  }, [
    credentials,
    isDeadlinePassed,
    isJoined,
    isServerFinished,
    join,
    publish,
    role,
  ]);

  // If join succeeded earlier but camera publish failed, retry once when still a player.
  useEffect(() => {
    if (
      role !== "player" ||
      !isJoined ||
      localVideoTrack ||
      isServerFinished ||
      isDeadlinePassed ||
      agoraError
    ) {
      return;
    }

    void publish().catch(() => {
      // Surfaced via agoraError.
    });
  }, [
    agoraError,
    isDeadlinePassed,
    isJoined,
    isServerFinished,
    localVideoTrack,
    publish,
    role,
  ]);

  // When the local deadline passes (or room already finished), finalize server-side.
  useEffect(() => {
    const shouldFinalize =
      roomStatus === "finished" || isDeadlinePassed;

    if (!shouldFinalize || finalizeRequestedRef.current || finalizedResult) {
      return;
    }

    finalizeRequestedRef.current = true;

    void (async () => {
      const payload = await finalize();
      if (!payload) {
        finalizeRequestedRef.current = false;
      }
    })();
  }, [finalize, finalizedResult, isDeadlinePassed, roomStatus]);

  // Retry finalize while the timer is up but the server has not closed the room yet.
  useEffect(() => {
    if (!isDeadlinePassed || finalizedResult || roomStatus !== "active") {
      return;
    }

    const retryId = window.setInterval(() => {
      if (finalizedResult || finalizeRequestedRef.current) {
        return;
      }
      finalizeRequestedRef.current = true;
      void finalize().then((payload) => {
        if (!payload) {
          finalizeRequestedRef.current = false;
        }
      });
    }, 5_000);

    return () => {
      window.clearInterval(retryId);
    };
  }, [finalize, finalizedResult, isDeadlinePassed, roomStatus]);

  // If finalize keeps failing, force server exit so the live list clears immediately.
  useEffect(() => {
    if (
      role !== "player" ||
      roomStatus !== "active" ||
      !isDeadlinePassed ||
      finalizedResult
    ) {
      return;
    }

    const fallbackId = window.setTimeout(() => {
      void exitMatch(false);
    }, 8_000);

    return () => {
      window.clearTimeout(fallbackId);
    };
  }, [
    exitMatch,
    finalizedResult,
    isDeadlinePassed,
    role,
    roomStatus,
  ]);

  // Leave Agora once the match is finished / deadline passed.
  useEffect(() => {
    if (!isMatchFinished || leftAgoraRef.current) {
      return;
    }

    leftAgoraRef.current = true;
    leaveFast();
  }, [isMatchFinished, leaveFast]);

  const player1Remote = useMemo(
    () => findRemoteUser(remoteUsers, PLAYER_AGORA_UID[1]),
    [remoteUsers],
  );
  const player2Remote = useMemo(
    () => findRemoteUser(remoteUsers, PLAYER_AGORA_UID[2]),
    [remoteUsers],
  );

  const isLocalPlayer1 = role === "player" && playerSlot === 1;
  const isLocalPlayer2 = role === "player" && playerSlot === 2;

  const combinedError = tokenError ?? agoraError;

  const voteHelperText = useMemo(() => {
    if (role === "player") {
      return "Players cannot vote in their own match.";
    }
    if (isServerFinished) {
      return "Voting is closed — this match has finished.";
    }
    if (isDeadlinePassed) {
      return "Voting is closed — match time is up.";
    }
    if (!isVotingOpen) {
      return "Voting opens when the match is active.";
    }
    if (hasVoted) {
      return null;
    }
    if (isCheckingExisting) {
      return "Checking your vote…";
    }
    return "Cast one vote for the player you think should win.";
  }, [
    hasVoted,
    isCheckingExisting,
    isDeadlinePassed,
    isServerFinished,
    isVotingOpen,
    role,
    roomStatus,
  ]);

  const votingDisabled =
    !canSubmitVotes ||
    hasVoted ||
    isMatchFinished ||
    isDeadlinePassed ||
    isServerFinished ||
    isCheckingExisting ||
    isFinalizing;

  if (finalizedResult) {
    return <MatchResult result={finalizedResult} playerNames={playerNames} />;
  }

  return (
    <section className="flex flex-1 flex-col gap-6">
      <MatchHeader
        roomCode={roomCode}
        role={role}
        playerSlot={playerSlot}
        playerNames={playerNames}
        viewerCount={viewerCount}
        spectatorCount={spectatorCount}
      />

      <ShareMatchLink roomCode={roomCode} />

      <MatchTimer
        display={display}
        isFinished={isDeadlinePassed || isServerFinished}
        hasDeadline={hasDeadline}
        hasStarted={hasStarted}
      />

      <ConnectionState
        state={
          isTokenLoading && connectionState === "idle"
            ? "connecting"
            : connectionState
        }
        channel={channel}
        error={combinedError}
      />

      <SplitScreen>
        <PlayerVideo
          playerSlot={1}
          label={playerNames[1]}
          isLocal={isLocalPlayer1}
          isMirrored={isLocalPlayer1 ? !snapEnabled : undefined}
          videoTrack={
            isLocalPlayer1 ? localVideoTrack : player1Remote?.videoTrack
          }
          audioTrack={
            isLocalPlayer1 ? localAudioTrack : player1Remote?.audioTrack
          }
          memeGifUrl={activeBySlot[1]?.meme.gifUrl}
          memeLabel={activeBySlot[1]?.meme.displayName}
        />
        <PlayerVideo
          playerSlot={2}
          label={playerNames[2]}
          isLocal={isLocalPlayer2}
          isMirrored={isLocalPlayer2 ? !snapEnabled : undefined}
          videoTrack={
            isLocalPlayer2 ? localVideoTrack : player2Remote?.videoTrack
          }
          audioTrack={
            isLocalPlayer2 ? localAudioTrack : player2Remote?.audioTrack
          }
          memeGifUrl={activeBySlot[2]?.meme.gifUrl}
          memeLabel={activeBySlot[2]?.meme.displayName}
        />
      </SplitScreen>

      <VoteBars
        metrics={metrics}
        isLoading={isMetricsLoading || isFinalizing}
        playerNames={playerNames}
      />

      {role === "spectator" ? (
        <VoteControls
          selectedVote={selectedVote}
          disabled={votingDisabled}
          isSubmitting={isSubmitting}
          playerNames={playerNames}
          onVote={(slot) => {
            void submitVote(slot);
          }}
          helperText={
            isFinalizing
              ? "Finalizing match…"
              : voteHelperText
          }
          error={
            voteError?.message ??
            realtimeError?.message ??
            finalizeError?.message ??
            null
          }
        />
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            {isFinalizing ? "Finalizing match…" : voteHelperText}
          </p>
          {role === "player" && playerSlot && !isMatchFinished ? (
            <>
              <SnapFilterPanel
                enabled={roomStatus === "active"}
                snapEnabled={snapEnabled}
                lenses={snapLenses}
                activeLensId={activeSnapLensId}
                error={snapError}
                onSelect={(lensId) => {
                  void applySnapLens(lensId);
                }}
              />
              <MemeSearchPanel
                enabled={roomStatus === "active"}
                onPick={(meme) => {
                  publishReaction(playerSlot, meme);
                }}
              />
            </>
          ) : null}
          <p className="text-xs text-muted">
            Share the link above so others can watch this match and vote.
          </p>
          {!isMatchFinished ? (
            <button
              type="button"
              onClick={() => {
                void exitMatch(true);
              }}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition-colors hover:bg-red-100"
            >
              Leave match — ends for everyone
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
}
