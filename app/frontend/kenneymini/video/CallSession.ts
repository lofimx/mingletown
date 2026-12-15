import type { LocalMedia } from "../../framework/media/LocalMedia";
import type { SpeakerOutput } from "../../framework/media/SpeakerOutput";
import { CallControls } from "../../framework/video/CallControls";
import { SIGNAL_TYPES, type SignalType } from "../../framework/video/Negotiation";
import { PeerMesh } from "../../framework/video/PeerMesh";
import type { ConnectionLineData } from "../../framework/video/VideoMesh";
import { VideoStrip } from "../../framework/video/VideoStrip";
import type { Roster } from "../core/Roster";
import type { Vec2 } from "../core/types";
import type { CallMode, PlayerAction } from "./CallMode";
import { ExplicitCalls } from "./ExplicitCalls";
import { ProximityCalls } from "./ProximityCalls";
import { RoomCall } from "./RoomCall";

export type VideoMode = "explicit" | "room" | "proximity";
type Perform = (action: string, data: Record<string, unknown>) => void;

/**
 * Wires the map's call mode to the peer mesh, the video strip and the call
 * controls. Kenney Mini specific only in which modes exist and how they're chosen.
 */
export class CallSession {
  private readonly peers: PeerMesh;
  private readonly strip: VideoStrip;
  private readonly controls: CallControls;
  readonly mode: CallMode;
  onChange: () => void = () => {};
  /** Spoken to screen readers (see Announcer). */
  announce: (text: string) => void = () => {};

  constructor(
    private readonly root: HTMLElement,
    local: string,
    videoMode: VideoMode,
    media: LocalMedia,
    speaker: SpeakerOutput,
    perform: Perform,
    avatarFor: (username: string) => string | null,
  ) {
    const signal = (to: string, type: SignalType, payload?: unknown) =>
      perform("signal", { to, signal_type: type, payload: payload ?? {} });

    this.strip = new VideoStrip(root, local, media, speaker, avatarFor);
    this.controls = new CallControls(root, media, speaker);
    this.peers = new PeerMesh(local, media, signal, {
      remoteStream: (u, stream) => this.strip.addRemote(u, stream),
      connected: (u) => {
        this.announce(`You're on a call with ${u}.`);
        this.strip.setConnected(u);
        this.mode.peerConnected(u);
        this.refresh();
      },
      closed: (u) => {
        this.announce(`Call with ${u} ended.`);
        this.strip.remove(u);
        this.mode.peerClosed(u);
        this.refresh();
      },
      mediaState: (u, state) => this.strip.setMediaState(u, state),
    });

    const sendLines = (lines: ConnectionLineData[]) => perform("call_lines", { lines });
    this.mode =
      videoMode === "room" ? new RoomCall(local, this.peers)
      : videoMode === "proximity" ? new ProximityCalls(local, this.peers)
      : new ExplicitCalls(local, this.peers, signal, sendLines);

    this.controls.onLeave = () => {
      this.mode.leave();
      this.refresh();
    };
    root.dataset.videoMode = videoMode;
    this.refresh();
  }

  /** Routes a cable message: WebRTC signals to the mode then the mesh, the rest to the mode. */
  receive(message: Record<string, unknown>): void {
    if (message.type === "signal") {
      const type = message.signal_type as SignalType;
      if (!SIGNAL_TYPES.includes(type)) return;
      const from = String(message.from);
      if (!this.mode.handleSignal(from, type, message.payload)) this.peers.handleSignal(from, type, message.payload);
      this.refresh();
    } else {
      this.mode.cableMessage(message);
      this.refresh();
    }
  }

  rosterChanged(roster: Roster): void {
    this.mode.rosterChanged(roster);
    this.refresh();
  }

  tick(self: Vec2, roster: Roster): void {
    this.mode.tick(self, roster);
  }

  actionFor(username: string): PlayerAction | null {
    return this.mode.actionFor(username);
  }

  activate(username: string): void {
    this.mode.activate(username);
    this.refresh();
  }

  /** The current click-to-call group's chat thread token, if any. */
  callThread(): string | null {
    return this.mode.thread();
  }

  openDevices(): void {
    this.controls.openDevices();
  }

  lines(): ConnectionLineData[] {
    return this.mode.lines();
  }

  private refresh(): void {
    const inCall = this.peers.size > 0;
    this.strip.setInCall(inCall);
    this.controls.setLeavable(this.mode.leavable && inCall);
    this.root.dataset.inCall = String(inCall);
    this.onChange();
  }
}
