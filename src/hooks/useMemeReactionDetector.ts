"use client";

import { useEffect, useRef } from "react";
import type { ILocalVideoTrack } from "agora-rtc-sdk-ng";

import {
  getMemeForLabel,
  type MemeLabel,
} from "@/lib/meme/catalog";
import type { AgoraPlayerSlot } from "@/types/agora";

const SAMPLE_INTERVAL_MS = 400;
const COOLDOWN_MS = 9_000;
const SCORE_THRESHOLD = 0.55;
const HOLD_FRAMES = 2;

type BlendshapeScore = {
  categoryName: string;
  score: number;
};

type DetectedReaction = {
  playerSlot: AgoraPlayerSlot;
  memeId: string;
  label: MemeLabel;
};

type UseMemeReactionDetectorOptions = {
  enabled: boolean;
  playerSlot: AgoraPlayerSlot;
  localVideoTrack: ILocalVideoTrack | null;
  onDetect: (reaction: DetectedReaction) => void;
};

function scoreByName(shapes: BlendshapeScore[], name: string): number {
  return shapes.find((shape) => shape.categoryName === name)?.score ?? 0;
}

function labelFromFace(shapes: BlendshapeScore[]): MemeLabel | null {
  const smile =
    (scoreByName(shapes, "mouthSmileLeft") +
      scoreByName(shapes, "mouthSmileRight")) /
    2;
  const jawOpen = scoreByName(shapes, "jawOpen");
  const eyeWide =
    (scoreByName(shapes, "eyeWideLeft") + scoreByName(shapes, "eyeWideRight")) /
    2;
  const frown =
    (scoreByName(shapes, "mouthFrownLeft") +
      scoreByName(shapes, "mouthFrownRight")) /
    2;
  const browDown =
    (scoreByName(shapes, "browDownLeft") +
      scoreByName(shapes, "browDownRight")) /
    2;

  const ranked: Array<{ label: MemeLabel; score: number }> = [
    { label: "smile", score: smile },
    { label: "surprise", score: Math.max(jawOpen, eyeWide * 0.9) },
    { label: "sad", score: frown },
    { label: "angry", score: browDown },
  ];

  ranked.sort((a, b) => b.score - a.score);
  const top = ranked[0];
  if (!top || top.score < SCORE_THRESHOLD) {
    return null;
  }
  return top.label;
}

type Landmark = { x: number; y: number; z: number };

function labelFromPose(landmarks: Landmark[]): MemeLabel | null {
  // MediaPipe pose indexes: 11/12 shoulders, 15/16 wrists, 13/14 elbows
  const leftShoulder = landmarks[11];
  const rightShoulder = landmarks[12];
  const leftElbow = landmarks[13];
  const rightElbow = landmarks[14];
  const leftWrist = landmarks[15];
  const rightWrist = landmarks[16];

  if (
    !leftShoulder ||
    !rightShoulder ||
    !leftElbow ||
    !rightElbow ||
    !leftWrist ||
    !rightWrist
  ) {
    return null;
  }

  const shoulderY = (leftShoulder.y + rightShoulder.y) / 2;
  const bothHandsUp =
    leftWrist.y < shoulderY - 0.12 && rightWrist.y < shoulderY - 0.12;

  if (bothHandsUp) {
    return "hands_up";
  }

  // Wave: one wrist high and moving side-to-side is hard without history;
  // approximate as one hand clearly above shoulder while other is down.
  const leftWave =
    leftWrist.y < shoulderY - 0.15 && rightWrist.y > shoulderY - 0.02;
  const rightWave =
    rightWrist.y < shoulderY - 0.15 && leftWrist.y > shoulderY - 0.02;
  if (leftWave || rightWave) {
    return "wave";
  }

  // Thumbs-up-ish: wrist near chest height, elbow bent (wrist above elbow).
  const leftThumbish =
    leftWrist.y < leftElbow.y &&
    leftWrist.y > shoulderY - 0.05 &&
    leftWrist.y < shoulderY + 0.2 &&
    Math.abs(leftWrist.x - leftShoulder.x) < 0.25;
  const rightThumbish =
    rightWrist.y < rightElbow.y &&
    rightWrist.y > shoulderY - 0.05 &&
    rightWrist.y < shoulderY + 0.2 &&
    Math.abs(rightWrist.x - rightShoulder.x) < 0.25;

  if (leftThumbish || rightThumbish) {
    return "thumbs_up";
  }

  // Facepalm: one wrist near face center (high, near midline).
  const midX = (leftShoulder.x + rightShoulder.x) / 2;
  const facepalm =
    (Math.abs(leftWrist.x - midX) < 0.12 && leftWrist.y < shoulderY - 0.05) ||
    (Math.abs(rightWrist.x - midX) < 0.12 && rightWrist.y < shoulderY - 0.05);

  if (facepalm) {
    return "facepalm";
  }

  return null;
}

/**
 * On-device MediaPipe face/pose sampling for local player meme reactions.
 */
export function useMemeReactionDetector({
  enabled,
  playerSlot,
  localVideoTrack,
  onDetect,
}: UseMemeReactionDetectorOptions): void {
  const onDetectRef = useRef(onDetect);
  onDetectRef.current = onDetect;

  useEffect(() => {
    if (!enabled || !localVideoTrack) {
      return;
    }

    let cancelled = false;
    let faceLandmarker: {
      detectForVideo: (
        video: HTMLVideoElement,
        timestamp: number,
      ) => {
        faceBlendshapes?: Array<{ categories: BlendshapeScore[] }>;
      };
      close: () => void;
    } | null = null;
    let poseLandmarker: {
      detectForVideo: (
        video: HTMLVideoElement,
        timestamp: number,
      ) => {
        landmarks?: Landmark[][];
      };
      close: () => void;
    } | null = null;

    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "true");

    let mediaStream: MediaStream | null = null;
    let intervalId: number | null = null;
    let lastFiredAt = 0;
    let pendingLabel: MemeLabel | null = null;
    let pendingCount = 0;

    async function setup() {
      try {
        const track = localVideoTrack!.getMediaStreamTrack();
        mediaStream = new MediaStream([track]);
        video.srcObject = mediaStream;
        await video.play().catch(() => undefined);

        // Wait until frames have real dimensions (avoids NORM_RECT spam).
        if (video.videoWidth === 0) {
          await new Promise<void>((resolve) => {
            const onReady = () => {
              video.removeEventListener("loadeddata", onReady);
              resolve();
            };
            video.addEventListener("loadeddata", onReady);
            window.setTimeout(onReady, 1500);
          });
        }

        if (cancelled) {
          return;
        }

        const vision = await import("@mediapipe/tasks-vision");
        if (cancelled) {
          return;
        }

        const fileset = await vision.FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm",
        );

        // CPU avoids GPU/OpenGL fallback noise in Next.js overlay.
        faceLandmarker = await vision.FaceLandmarker.createFromOptions(
          fileset,
          {
            baseOptions: {
              modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
              delegate: "CPU",
            },
            runningMode: "VIDEO",
            numFaces: 1,
            outputFaceBlendshapes: true,
          },
        );

        poseLandmarker = await vision.PoseLandmarker.createFromOptions(
          fileset,
          {
            baseOptions: {
              modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
              delegate: "CPU",
            },
            runningMode: "VIDEO",
            numPoses: 1,
          },
        );

        if (cancelled) {
          faceLandmarker.close();
          poseLandmarker.close();
          return;
        }

        let lastTimestamp = 0;

        intervalId = window.setInterval(() => {
          if (
            cancelled ||
            !faceLandmarker ||
            !poseLandmarker ||
            video.readyState < 2 ||
            video.videoWidth < 2 ||
            video.videoHeight < 2
          ) {
            return;
          }

          const now = performance.now();
          if (now - lastFiredAt < COOLDOWN_MS) {
            return;
          }

          // MediaPipe VIDEO mode requires strictly increasing timestamps.
          const timestamp = Math.max(now, lastTimestamp + 1);
          lastTimestamp = timestamp;

          let label: MemeLabel | null = null;

          try {
            const faceResult = faceLandmarker.detectForVideo(video, timestamp);
            const shapes = faceResult.faceBlendshapes?.[0]?.categories ?? [];
            label = labelFromFace(shapes);
          } catch {
            // Skip frame on transient vision errors.
          }

          if (!label) {
            try {
              const poseResult = poseLandmarker.detectForVideo(
                video,
                timestamp + 0.5,
              );
              lastTimestamp = timestamp + 0.5;
              const landmarks = poseResult.landmarks?.[0];
              if (landmarks) {
                label = labelFromPose(landmarks as Landmark[]);
              }
            } catch {
              // Skip frame on transient vision errors.
            }
          }

          if (!label) {
            pendingLabel = null;
            pendingCount = 0;
            return;
          }

          if (pendingLabel === label) {
            pendingCount += 1;
          } else {
            pendingLabel = label;
            pendingCount = 1;
          }

          if (pendingCount < HOLD_FRAMES) {
            return;
          }

          const meme = getMemeForLabel(label);
          if (!meme) {
            return;
          }

          lastFiredAt = now;
          pendingLabel = null;
          pendingCount = 0;
          onDetectRef.current({
            playerSlot,
            memeId: meme.id,
            label,
          });
        }, SAMPLE_INTERVAL_MS);
      } catch {
        // Model CDN / WASM load can fail offline — meme search still works.
      }
    }

    void setup();

    return () => {
      cancelled = true;
      if (intervalId != null) {
        window.clearInterval(intervalId);
      }
      faceLandmarker?.close();
      poseLandmarker?.close();
      video.pause();
      video.srcObject = null;
      // Do not stop Agora's MediaStreamTrack — owned by useAgora.
      mediaStream = null;
    };
  }, [enabled, localVideoTrack, playerSlot]);
}
