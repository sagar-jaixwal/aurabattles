import type { SnapLensOption } from "@/lib/snap/config";
import { getSnapApiToken, getSnapLensGroupId } from "@/lib/snap/config";

type CameraKitModule = typeof import("@snap/camera-kit");
type CameraKit = Awaited<
  ReturnType<CameraKitModule["bootstrapCameraKit"]>
>;
type CameraKitSession = Awaited<ReturnType<CameraKit["createSession"]>>;
type Lens = Awaited<
  ReturnType<CameraKit["lensRepository"]["loadLensGroups"]>
>["lenses"][number];

/**
 * Owns a Snap Camera Kit session: camera → Lens → canvas → MediaStreamTrack
 * suitable for Agora custom video publish.
 */
export class SnapCameraPipeline {
  private cameraKit: CameraKit | null = null;
  private session: CameraKitSession | null = null;
  private sourceStream: MediaStream | null = null;
  private outputStream: MediaStream | null = null;
  private lensesById = new Map<string, Lens>();
  private disposed = false;

  async start(
    cameraStream: MediaStream,
  ): Promise<{ outputTrack: MediaStreamTrack; lenses: SnapLensOption[] }> {
    if (this.disposed) {
      throw new Error("Snap pipeline already disposed");
    }

    const apiToken = getSnapApiToken();
    const lensGroupId = getSnapLensGroupId();
    if (!apiToken || !lensGroupId) {
      throw new Error("Snap Camera Kit is not configured");
    }

    const {
      bootstrapCameraKit,
      createMediaStreamSource,
      Transform2D,
    } = await import("@snap/camera-kit");

    this.cameraKit = await bootstrapCameraKit({ apiToken });
    this.session = await this.cameraKit.createSession();

    // Off-DOM canvases — Agora consumes captureStream, not the canvas UI.
    const liveCanvas = this.session.output.live;
    const captureCanvas = this.session.output.capture;
    liveCanvas.style.display = "none";
    captureCanvas.style.display = "none";
    document.body.appendChild(liveCanvas);
    document.body.appendChild(captureCanvas);

    this.session.events.addEventListener("error", (event) => {
      console.warn("[snap] session error", event.detail?.error);
    });

    this.sourceStream = cameraStream;
    const source = createMediaStreamSource(cameraStream, {
      cameraType: "user",
      transform: Transform2D.MirrorX,
    });
    await this.session.setSource(source);

    const videoTrack = cameraStream.getVideoTracks()[0];
    const settings = videoTrack?.getSettings();
    const width = settings?.width ?? 640;
    const height = settings?.height ?? 480;
    await source.setRenderSize(width, height);

    const { lenses } = await this.cameraKit.lensRepository.loadLensGroups([
      lensGroupId,
    ]);
    this.lensesById.clear();
    const options: SnapLensOption[] = [];
    for (const lens of lenses) {
      this.lensesById.set(lens.id, lens);
      options.push({
        id: lens.id,
        groupId: lens.groupId,
        name: lens.name || "Lens",
        iconUrl: lens.iconUrl,
      });
    }

    // Capture target = what remote viewers / Agora should see.
    await this.session.play("live");
    await this.session.play("capture");

    this.outputStream = captureCanvas.captureStream(30);
    const outputTrack = this.outputStream.getVideoTracks()[0];
    if (!outputTrack) {
      throw new Error("Snap capture stream has no video track");
    }

    return { outputTrack, lenses: options };
  }

  async applyLens(lensId: string): Promise<void> {
    if (!this.session) {
      throw new Error("Snap session not started");
    }
    const lens = this.lensesById.get(lensId);
    if (!lens) {
      throw new Error("Unknown Snap lens");
    }
    await this.session.applyLens(lens);
  }

  async clearLens(): Promise<void> {
    if (!this.session) {
      return;
    }
    await this.session.removeLens();
  }

  dispose(): void {
    this.disposed = true;

    try {
      void this.session?.pause();
    } catch {
      // ignore
    }

    for (const canvas of [
      this.session?.output.live,
      this.session?.output.capture,
    ]) {
      canvas?.remove();
    }

    this.outputStream?.getTracks().forEach((track) => track.stop());
    this.sourceStream?.getTracks().forEach((track) => track.stop());

    this.outputStream = null;
    this.sourceStream = null;
    this.session = null;
    this.cameraKit = null;
    this.lensesById.clear();
  }
}
