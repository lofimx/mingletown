import { DeviceList, type DeviceKind } from "./DeviceList";
import type { DevicePreferences } from "./DevicePreferences";
import type { DeviceSelection } from "./DeviceSelection";

export type TrackKind = "audio" | "video";
type TrackListener = (kind: TrackKind, track: MediaStreamTrack | null) => void;

const INPUT_KIND: Record<TrackKind, "audioinput" | "videoinput"> = { audio: "audioinput", video: "videoinput" };

/**
 * The local microphone and camera: which devices, whether they're on, and the
 * live tracks. Peer connections listen for track changes and swap them in
 * with replaceTrack, so switching devices or toggling the camera never
 * renegotiates a call.
 *
 * - Mic off = the audio track is disabled (sends silence, no re-prompt).
 * - Camera off = the video track is stopped (the camera light goes off).
 * - "System default" follows the OS default as it changes.
 */
export class LocalMedia {
  private audioTrack: MediaStreamTrack | null = null;
  private videoTrack: MediaStreamTrack | null = null;
  private _micOn = false;
  private _cameraOn = false;
  private _selection: DeviceSelection;
  private _devices = DeviceList.empty();
  private _error: string | null = null;
  private readonly trackListeners = new Set<TrackListener>();
  private readonly changeListeners = new Set<() => void>();
  /** Local preview stream (current tracks). */
  readonly preview = new MediaStream();

  constructor(
    private readonly prefs: DevicePreferences,
    private readonly md: MediaDevices | undefined = navigator.mediaDevices,
  ) {
    this._selection = prefs.loadSelection();
    this.md?.addEventListener?.("devicechange", () => void this.onDeviceChange());
  }

  get supported(): boolean {
    return typeof this.md?.getUserMedia === "function";
  }
  get micOn(): boolean {
    return this._micOn;
  }
  get cameraOn(): boolean {
    return this._cameraOn;
  }
  get selection(): DeviceSelection {
    return this._selection;
  }
  get devices(): DeviceList {
    return this._devices;
  }
  /** A user-facing explanation of the last capture failure, if any. */
  get error(): string | null {
    return this._error;
  }

  /** The track to send for a kind (the audio track is sent even when muted, as silence). */
  track(kind: TrackKind): MediaStreamTrack | null {
    return kind === "audio" ? this.audioTrack : this.videoTrack;
  }

  onTrack(listener: TrackListener): () => void {
    this.trackListeners.add(listener);
    return () => this.trackListeners.delete(listener);
  }

  onChange(listener: () => void): () => void {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  }

  /** Requests permission and starts the chosen inputs together (one browser prompt). */
  async start(mic: boolean, camera: boolean): Promise<void> {
    if (this.supported && (mic || camera)) {
      try {
        const stream = await this.md!.getUserMedia({
          audio: mic ? this._selection.trackConstraints("audioinput") : false,
          video: camera ? this._selection.trackConstraints("videoinput") : false,
        });
        this._error = null;
        for (const t of stream.getTracks()) this.setTrack(t.kind as TrackKind, t);
        this._micOn = mic && !!this.audioTrack;
        this._cameraOn = camera && !!this.videoTrack;
        if (this.audioTrack) this.audioTrack.enabled = this._micOn;
      } catch {
        // One device may be busy or denied: try each on its own.
        if (mic) await this.setMic(true);
        if (camera) await this.setCamera(true);
      }
    }
    await this.refreshDevices();
    this.emitChange();
  }

  async setMic(on: boolean): Promise<void> {
    if (on && !this.audioTrack) this.setTrack("audio", await this.acquire("audio"));
    this._micOn = on && !!this.audioTrack;
    if (this.audioTrack) this.audioTrack.enabled = this._micOn;
    await this.refreshDevices();
    this.emitChange();
  }

  async setCamera(on: boolean): Promise<void> {
    if (on) {
      const track = this.videoTrack ?? (await this.acquire("video"));
      this.setTrack("video", track);
      this._cameraOn = !!track;
    } else {
      this.setTrack("video", null);
      this._cameraOn = false;
    }
    await this.refreshDevices();
    this.emitChange();
  }

  /** Chooses a device (null = System default) and switches live tracks to it. */
  async select(kind: DeviceKind, id: string | null): Promise<void> {
    this._selection = this._selection.with(kind, id);
    this.prefs.saveSelection(this._selection);
    if (kind === "audioinput" && this.audioTrack) await this.reacquire("audio");
    if (kind === "videoinput" && this._cameraOn) await this.reacquire("video");
    this.emitChange();
  }

  stop(): void {
    this.setTrack("audio", null);
    this.setTrack("video", null);
    this._micOn = this._cameraOn = false;
  }

  private async reacquire(kind: TrackKind): Promise<void> {
    const track = await this.acquire(kind);
    if (!track) return; // keep the old track rather than going silent/dark
    this.setTrack(kind, track);
    if (kind === "audio") track.enabled = this._micOn;
  }

  private async acquire(kind: TrackKind): Promise<MediaStreamTrack | null> {
    if (!this.supported) {
      this._error = "This browser can't use a camera or microphone.";
      return null;
    }
    const constraints = this._selection.trackConstraints(INPUT_KIND[kind]);
    try {
      const stream = await this.md!.getUserMedia(kind === "audio" ? { audio: constraints } : { video: constraints });
      this._error = null;
      return stream.getTracks()[0] ?? null;
    } catch (e) {
      this._error = describeError(e, kind);
      return null;
    }
  }

  private setTrack(kind: TrackKind, track: MediaStreamTrack | null): void {
    const old = this.track(kind);
    if (old === track) return;
    if (old) {
      old.onended = null;
      old.stop();
      this.preview.removeTrack(old);
    }
    if (kind === "audio") this.audioTrack = track;
    else this.videoTrack = track;
    if (track) {
      this.preview.addTrack(track);
      track.onended = () => void this.onTrackEnded(kind);
    }
    for (const listener of this.trackListeners) listener(kind, track);
  }

  /** A device was unplugged or revoked mid-call: fall back to System default. */
  private async onTrackEnded(kind: TrackKind): Promise<void> {
    await this.refreshDevices();
    this._selection = this._selection.resolve(this._devices);
    if (kind === "audio" || this._cameraOn) await this.reacquire(kind);
    this.emitChange();
  }

  private async onDeviceChange(): Promise<void> {
    await this.refreshDevices();
    this._selection = this._selection.resolve(this._devices);
    for (const kind of ["audio", "video"] as const) {
      const track = this.track(kind);
      if (!track || this._selection.get(INPUT_KIND[kind]) !== null) continue;
      const defaultGroup = this._devices.defaultGroupId(INPUT_KIND[kind]);
      if (defaultGroup && track.getSettings().groupId !== defaultGroup) await this.reacquire(kind);
    }
    this.emitChange();
  }

  private async refreshDevices(): Promise<void> {
    if (!this.md?.enumerateDevices) return;
    try {
      this._devices = DeviceList.from(await this.md.enumerateDevices());
    } catch {
      // Keep the previous list.
    }
  }

  private emitChange(): void {
    for (const listener of this.changeListeners) listener();
  }
}

function describeError(e: unknown, kind: TrackKind): string {
  const device = kind === "audio" ? "microphone" : "camera";
  const name = e instanceof DOMException ? e.name : "";
  switch (name) {
    case "NotAllowedError":
      return `Permission to use your ${device} was denied. Allow it in your browser's site settings.`;
    case "NotFoundError":
    case "OverconstrainedError":
      return `No ${device} was found.`;
    case "NotReadableError":
      return `Your ${device} is being used by another app.`;
    default:
      return `Couldn't start your ${device}.`;
  }
}
