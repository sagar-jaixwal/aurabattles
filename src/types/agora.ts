import type {
  ConnectionState,
  IAgoraRTCClient,
  IAgoraRTCRemoteUser,
  ICameraVideoTrack,
  ILocalAudioTrack,
  ILocalVideoTrack,
  IMicrophoneAudioTrack,
} from "agora-rtc-sdk-ng";

export type AgoraRole = "player" | "spectator";

export type AgoraPlayerSlot = 1 | 2;

export type UseAgoraOptions = {
  roomCode: string;
  role: AgoraRole;
  /** Expected for players; ignored for spectators. */
  playerSlot?: AgoraPlayerSlot;
};

/**
 * Credentials from the server token endpoint.
 * Never include AGORA_APP_CERTIFICATE here.
 */
export type AgoraJoinCredentials = {
  appId: string;
  token: string | null;
  uid: number;
};

export type AgoraTokenResponse = {
  appId: string;
  channel: string;
  token: string;
  uid: number;
};

export type AgoraConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnecting"
  | "disconnected"
  | "failed";

export type UseAgoraResult = {
  client: IAgoraRTCClient | null;
  channel: string;
  role: AgoraRole;
  playerSlot?: AgoraPlayerSlot;
  connectionState: AgoraConnectionState;
  agoraConnectionState: ConnectionState | null;
  localVideoTrack: ICameraVideoTrack | ILocalVideoTrack | null;
  localAudioTrack: IMicrophoneAudioTrack | ILocalAudioTrack | null;
  remoteUsers: IAgoraRTCRemoteUser[];
  isJoined: boolean;
  isPublishing: boolean;
  error: Error | null;
  join: (credentials: AgoraJoinCredentials) => Promise<void>;
  publish: () => Promise<void>;
  leave: () => Promise<void>;
  /** Stop tracks + leave channel immediately — use on exit/unload to save minutes. */
  leaveFast: () => void;
  cleanup: () => Promise<void>;
  muteAudio: (muted?: boolean) => Promise<void>;
  toggleCamera: (enabled?: boolean) => Promise<void>;
};
