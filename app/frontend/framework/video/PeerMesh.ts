import type { LocalMedia, TrackKind } from "../media/LocalMedia";
import { iceServers } from "./IceServers";
import { shouldInitiate, type MediaState, type SignalType } from "./Negotiation";

/** Sends a signal to one other participant (the world relays it via its channel). */
export type Signaller = (to: string, type: SignalType, payload?: unknown) => void;

export interface PeerMeshEvents {
  /** A remote participant's stream (tracks are added to it as they arrive). */
  remoteStream(username: string, stream: MediaStream): void;
  /** A connection to +username+ is being set up (either side started it). */
  opening(username: string): void;
  connected(username: string): void;
  closed(username: string): void;
  mediaState(username: string, state: MediaState): void;
}

interface Peer {
  readonly pc: RTCPeerConnection;
  readonly stream: MediaStream;
  remoteSet: boolean;
  pendingIce: RTCIceCandidateInit[];
}

const KINDS: readonly TrackKind[] = ["audio", "video"];

/**
 * Peer-to-peer WebRTC connections to any number of participants.
 *
 * - One offerer per pair (shouldInitiate); the other side sends request_offer.
 * - The offerer creates one audio and one video transceiver up front, so local
 *   track changes (device switch, camera on/off) are applied with replaceTrack
 *   and never need renegotiation.
 * - Whether to take part in a connection is the call mode's decision (accepts).
 */
export class PeerMesh {
  private readonly peers = new Map<string, Peer>();
  private ice: RTCConfiguration | null = null;
  private readonly iceReady: Promise<void>;
  /** Set by the call mode: may this participant connect to us? */
  accepts: (username: string) => boolean = () => false;

  constructor(
    private readonly localUsername: string,
    private readonly media: LocalMedia,
    private readonly signal: Signaller,
    private readonly events: PeerMeshEvents,
  ) {
    this.iceReady = iceServers().then((config) => {
      this.ice = config;
    });
    media.onTrack((kind, track) => this.replaceTrack(kind, track));
    media.onChange(() => this.broadcastMediaState());
  }

  has(username: string): boolean {
    return this.peers.has(key(username));
  }

  usernames(): string[] {
    return [...this.peers.keys()];
  }

  get size(): number {
    return this.peers.size;
  }

  /** Starts (or asks the other side to start) a connection. */
  connect(username: string): void {
    if (this.has(username)) return;
    if (shouldInitiate(this.localUsername, username)) void this.initiate(username);
    else this.signal(username, "request_offer");
  }

  /** Ends a connection; notify tells the other side so it closes too. */
  disconnect(username: string, notify = true): void {
    const peer = this.peers.get(key(username));
    if (!peer) return;
    if (notify) this.signal(username, "call_ended");
    this.close(username);
  }

  disconnectAll(notify = true): void {
    for (const username of this.usernames()) this.disconnect(username, notify);
  }

  /** Handles WebRTC signals; returns false for types it doesn't own. */
  handleSignal(from: string, type: SignalType, payload: unknown): boolean {
    switch (type) {
      case "request_offer":
        if (this.accepts(from) && shouldInitiate(this.localUsername, from) && !this.has(from)) void this.initiate(from);
        return true;
      case "offer":
        if (this.accepts(from)) void this.answer(from, payload as RTCSessionDescriptionInit);
        return true;
      case "answer":
        void this.applyAnswer(from, payload as RTCSessionDescriptionInit);
        return true;
      case "ice":
        void this.addIce(from, payload as RTCIceCandidateInit);
        return true;
      case "media_state":
        this.events.mediaState(from, payload as MediaState);
        return true;
      case "call_ended":
        this.close(from);
        return true;
      default:
        return false;
    }
  }

  private async initiate(username: string): Promise<void> {
    await this.iceReady;
    if (this.has(username)) return; // another path got here first while we waited
    const peer = this.create(username);
    for (const kind of KINDS) {
      const track = this.media.track(kind);
      peer.pc.addTransceiver(track ?? kind, { direction: "sendrecv" });
    }
    try {
      await peer.pc.setLocalDescription(await peer.pc.createOffer());
      this.signal(username, "offer", peer.pc.localDescription?.toJSON());
    } catch (e) {
      console.error("[PeerMesh] offer failed", username, e);
      this.disconnect(username);
    }
  }

  private async answer(from: string, offer: RTCSessionDescriptionInit): Promise<void> {
    await this.iceReady;
    const peer = this.peers.get(key(from)) ?? this.create(from);
    try {
      await peer.pc.setRemoteDescription(offer);
      peer.remoteSet = true;
      for (const t of peer.pc.getTransceivers()) {
        const kind = t.receiver.track.kind as TrackKind;
        t.direction = "sendrecv";
        await t.sender.replaceTrack(this.media.track(kind));
      }
      await this.drainIce(peer);
      await peer.pc.setLocalDescription(await peer.pc.createAnswer());
      this.signal(from, "answer", peer.pc.localDescription?.toJSON());
    } catch (e) {
      console.error("[PeerMesh] answer failed", from, e);
      this.disconnect(from);
    }
  }

  private async applyAnswer(from: string, answer: RTCSessionDescriptionInit): Promise<void> {
    const peer = this.peers.get(key(from));
    if (!peer || peer.pc.signalingState !== "have-local-offer") return;
    await peer.pc.setRemoteDescription(answer);
    peer.remoteSet = true;
    await this.drainIce(peer);
  }

  private async addIce(from: string, candidate: RTCIceCandidateInit): Promise<void> {
    const peer = this.peers.get(key(from));
    if (!peer) return;
    if (peer.remoteSet) await peer.pc.addIceCandidate(candidate).catch(() => undefined);
    else peer.pendingIce.push(candidate);
  }

  private async drainIce(peer: Peer): Promise<void> {
    for (const candidate of peer.pendingIce) await peer.pc.addIceCandidate(candidate).catch(() => undefined);
    peer.pendingIce = [];
  }

  /** Synchronous, so no other signal can interleave between "absent" and "registered". */
  private create(username: string): Peer {
    this.close(username);
    const pc = new RTCPeerConnection(this.ice ?? undefined);
    const peer: Peer = { pc, stream: new MediaStream(), remoteSet: false, pendingIce: [] };
    this.peers.set(key(username), peer);

    pc.onicecandidate = (e) => {
      if (e.candidate) this.signal(username, "ice", e.candidate.toJSON());
    };
    pc.ontrack = (e) => {
      if (!peer.stream.getTracks().includes(e.track)) peer.stream.addTrack(e.track);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        this.events.connected(username);
        this.signal(username, "media_state", this.mediaState());
      } else if (pc.connectionState === "failed") {
        this.disconnect(username);
      }
    };
    this.events.remoteStream(username, peer.stream);
    this.events.opening(username);
    return peer;
  }

  private close(username: string): void {
    const peer = this.peers.get(key(username));
    if (!peer) return;
    this.peers.delete(key(username));
    peer.pc.close();
    this.events.closed(username);
  }

  private replaceTrack(kind: TrackKind, track: MediaStreamTrack | null): void {
    for (const peer of this.peers.values()) {
      for (const t of peer.pc.getTransceivers()) {
        if (t.receiver.track.kind === kind && t.currentDirection !== "stopped") void t.sender.replaceTrack(track).catch(() => undefined);
      }
    }
  }

  private mediaState(): MediaState {
    return { mic: this.media.micOn, camera: this.media.cameraOn };
  }

  private broadcastMediaState(): void {
    const state = this.mediaState();
    for (const username of this.usernames()) this.signal(username, "media_state", state);
  }
}

function key(username: string): string {
  return username.toLowerCase();
}
