import type { SignalType } from "./Negotiation";
import type { ConnectionLineData } from "./VideoMesh";
import type { Roster } from "../grid/Roster";
import type { Vec2 } from "../grid/types";

/** What clicking a player (or their roster entry) would do. */
export type PlayerAction = "call" | "join" | "in-call";

/**
 * A map's video behaviour (a map's video_mode). Owns *who* we connect to;
 * PeerMesh owns *how*.
 */
export interface CallMode {
  /** Whether "Leave call" makes sense (not in a room-wide call). */
  readonly leavable: boolean;
  rosterChanged(roster: Roster): void;
  tick(self: Vec2, roster: Roster): void;
  actionFor(username: string): PlayerAction | null;
  activate(username: string): void;
  /** Mode-level signals (e.g. call_group). Returns true if handled. */
  handleSignal(from: string, type: SignalType, payload: unknown): boolean;
  cableMessage(message: Record<string, unknown>): void;
  peerConnected(username: string): void;
  peerClosed(username: string): void;
  lines(): ConnectionLineData[];
  /** The current call's chat-thread token (click-to-call groups only). */
  thread(): string | null;
  leave(): void;
}
