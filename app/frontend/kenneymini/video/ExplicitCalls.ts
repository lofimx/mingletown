import type { PeerMesh, Signaller } from "../../framework/video/PeerMesh";
import type { SignalType } from "../../framework/video/Negotiation";
import { VideoMeshSet } from "../../framework/video/VideoMeshSet";
import type { ConnectionLineData } from "../../framework/video/VideoMesh";
import type { Roster } from "../core/Roster";
import { uuid } from "../../framework/uuid";
import type { CallMode, PlayerAction } from "./CallMode";

/**
 * Click-to-call (Plaza). Click a player to call them; click anyone already on
 * a call to join that group. Group membership, hub election and the lines
 * drawn between participants come from VideoMeshSet (ported from Diablo Town);
 * the hub broadcasts its group's lines so everyone on the map can see calls.
 */
export class ExplicitCalls implements CallMode {
  readonly leavable = true;
  private readonly meshes: VideoMeshSet;
  /** This group's chat thread token; shared only with group members via call_group. */
  private threadToken: string | null = null;

  constructor(
    private readonly local: string,
    private readonly peers: PeerMesh,
    private readonly signal: Signaller,
    private readonly sendLines: (lines: ConnectionLineData[]) => void,
  ) {
    this.meshes = new VideoMeshSet(local);
    peers.accepts = (username) => this.meshes.hasMember(username) || !this.meshes.local.isFull();
  }

  rosterChanged(roster: Roster): void {
    for (const username of this.peers.usernames()) {
      if (!roster.has(username)) this.peers.disconnect(username, false);
    }
  }

  tick(): void {}

  actionFor(username: string): PlayerAction | null {
    if (same(username, this.local)) return null;
    if (this.peers.has(username)) return "in-call";
    const inAnotherCall = this.meshes.allConnectionLines().some((l) => same(l.from, username) || same(l.to, username));
    return inAnotherCall ? "join" : "call";
  }

  activate(username: string): void {
    if (same(username, this.local) || this.peers.has(username) || this.meshes.local.isFull()) return;
    this.meshes.addMembers([this.local, username]);
    this.threadToken ??= uuid();
    const members = [...this.meshes.members];
    this.signal(username, "call_group", { members: members.filter((m) => !same(m, username)), thread: this.threadToken });
    for (const existing of this.peers.usernames()) {
      this.signal(existing, "call_group", { members: members.filter((m) => !same(m, existing)), thread: this.threadToken });
    }
    this.peers.connect(username);
    this.groupChanged();
  }

  handleSignal(from: string, type: SignalType, payload: unknown): boolean {
    if (type !== "call_group") return false;
    const data = payload as { members?: unknown[]; thread?: unknown };
    const members = (data.members ?? []).filter((m): m is string => typeof m === "string");
    const incoming = typeof data.thread === "string" ? data.thread : null;
    const senderKnows = new Set([from, ...members, this.local].map((m) => m.toLowerCase()));
    this.meshes.addMembers([this.local, ...members]);
    const chosen = mergeThreads(this.threadToken, incoming);
    const threadDiffers = chosen !== incoming;
    this.threadToken = chosen;

    // Merging two groups: tell everyone the full membership (and the surviving
    // thread) so all pairs connect and share one chat.
    const full = [...this.meshes.members];
    if (threadDiffers || full.some((m) => !senderKnows.has(m.toLowerCase()))) {
      for (const member of full) {
        if (!same(member, this.local)) this.signal(member, "call_group", { members: full.filter((m) => !same(m, member)), thread: this.threadToken });
      }
    }
    for (const member of members) {
      if (!same(member, this.local) && !same(member, from)) this.peers.connect(member);
    }
    this.groupChanged();
    return true;
  }

  cableMessage(message: Record<string, unknown>): void {
    if (message.type === "call_lines" && !same(String(message.username), this.local)) {
      this.meshes.receiveExternalLines(String(message.username), (message.lines ?? []) as ConnectionLineData[]);
    }
    // Late joiners need to see calls already in progress.
    if (message.type === "player_joined" && this.isHub()) this.broadcastLines();
  }

  peerConnected(username: string): void {
    this.meshes.addMembers([this.local, username]);
    this.groupChanged();
  }

  peerClosed(username: string): void {
    if (!this.meshes.hasMember(username)) return;
    this.meshes.removeMember(username);
    if (this.peers.size === 0) {
      this.meshes.clearLocal();
      this.threadToken = null;
      this.sendLines([]);
    } else {
      this.groupChanged();
    }
  }

  lines(): ConnectionLineData[] {
    return this.meshes.allConnectionLines();
  }

  thread(): string | null {
    return this.meshes.isInCall() ? this.threadToken : null;
  }

  leave(): void {
    this.peers.disconnectAll(true);
    this.meshes.clearLocal();
    this.threadToken = null;
    this.sendLines([]);
  }

  private isHub(): boolean {
    const hub = this.meshes.hubNode();
    return hub !== null && same(hub, this.local);
  }

  private groupChanged(): void {
    if (this.isHub()) this.broadcastLines();
  }

  private broadcastLines(): void {
    this.sendLines(this.meshes.connectionLines());
  }
}

/** Two groups merging keep the smaller thread token, so everyone converges on one chat. */
export function mergeThreads(current: string | null, incoming: string | null): string | null {
  if (!current) return incoming;
  if (!incoming) return current;
  return current < incoming ? current : incoming;
}

function same(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}
