import type { LocalMedia } from "../media/LocalMedia";
import type { MediaGate } from "../media/MediaGate";
import { el } from "../media/DevicePanel";
import type { SpeakerOutput } from "../media/SpeakerOutput";
import { CallControls } from "./CallControls";
import { SIGNAL_TYPES, type SignalType } from "./Negotiation";
import { PeerMesh } from "./PeerMesh";
import type { ConnectionLineData } from "./VideoMesh";
import { VideoStrip } from "./VideoStrip";
import type { Roster } from "../grid/Roster";
import type { Vec2 } from "../grid/types";
import type { CallMode, PlayerAction } from "./CallMode";
import { ExplicitCalls } from "./ExplicitCalls";
import { ProximityCalls } from "./ProximityCalls";
import { RoomCall } from "./RoomCall";

export type VideoMode = "explicit" | "room" | "proximity";
type Perform = (action: string, data: Record<string, unknown>) => void;

/**
 * A pretend call with a character who isn't a person (an NPC such as
 * Security): its picture comes from the world (a rendered stream), and what
 * it says is shown beside the tiles. No network.
 */
export interface NpcCall {
  readonly name: string;
  readonly stream: MediaStream;
  readonly words: string;
}

/**
 * Wires the map's call mode to the peer mesh, the video strip and the call
 * controls. A map's video_mode picks the mode (see Framework::MapRecord::VIDEO_MODES).
 */
export class CallSession {
  private readonly peers: PeerMesh;
  private readonly strip: VideoStrip;
  private readonly controls: CallControls;
  private readonly npcWords: HTMLElement;
  private npc: NpcCall | null = null;
  readonly mode: CallMode;
  onChange: () => void = () => {};
  /** The pretend call ended (Leave call): the world can stop drawing its picture. */
  onNpcEnded: (name: string) => void = () => {};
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
    private readonly gate: MediaGate,
  ) {
    const signal = (to: string, type: SignalType, payload?: unknown) =>
      perform("signal", { to, signal_type: type, payload: payload ?? {} });

    this.strip = new VideoStrip(root, local, media, speaker, avatarFor);
    this.controls = new CallControls(root, media, speaker);
    this.npcWords = el("aside", "mt-npc-words");
    this.npcWords.hidden = true;
    this.npcWords.dataset.testid = "npc-words";
    this.npcWords.tabIndex = 0; // it can scroll (and scrolls the strip on phones): reachable by keyboard
    this.peers = new PeerMesh(local, media, signal, {
      remoteStream: (u, stream) => this.strip.addRemote(u, stream),
      opening: (u) => {
        if (this.peers.size === 1 && !this.npc) this.gate.callStarting(u);
      },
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
      this.endNpcCall();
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

  lines(): ConnectionLineData[] {
    return this.mode.lines();
  }

  /**
   * Opens a pretend call with an NPC: its tile (named as not a real person),
   * yours (asking for the camera and mic if this starts your call), and what
   * it says. Leave call ends it.
   */
  talkTo(npc: NpcCall): void {
    if (this.npc?.name === npc.name) return;
    this.endNpcCall();
    if (this.peers.size === 0) this.gate.callStarting(npc.name);
    this.npc = npc;
    this.strip.addRemote(npc.name, npc.stream, `${npc.name} (not a real person)`);
    this.strip.setConnected(npc.name);
    this.strip.setMediaState(npc.name, { mic: false, camera: true });
    const heading = el("h2", "mt-npc-words__name", `${npc.name} says`);
    heading.id = "mt-npc-words-title";
    this.npcWords.setAttribute("aria-labelledby", heading.id);
    this.npcWords.replaceChildren(heading, ...npc.words.split(/\n{2,}/).map((p) => el("p", "mt-npc-words__text", p)));
    this.npcWords.hidden = false;
    this.strip.besideTile(npc.name, this.npcWords);
    this.announce(`${npc.name} is on video. They're not a real person. ${npc.name} says: ${npc.words}`);
    this.refresh();
  }

  /** Whether you're in a pretend call with +name+. */
  talkingTo(name: string): boolean {
    return this.npc?.name === name;
  }

  private endNpcCall(): void {
    const npc = this.npc;
    if (!npc) return;
    this.npc = null;
    this.strip.remove(npc.name);
    this.npcWords.hidden = true;
    this.npcWords.replaceChildren();
    this.npcWords.remove();
    this.announce(`Call with ${npc.name} ended.`);
    this.onNpcEnded(npc.name);
  }

  private refresh(): void {
    const inCall = this.peers.size > 0 || this.npc !== null;
    this.strip.setInCall(inCall);
    this.controls.setLeavable((this.mode.leavable && this.peers.size > 0) || this.npc !== null);
    this.root.dataset.inCall = String(inCall);
    this.onChange();
  }
}
