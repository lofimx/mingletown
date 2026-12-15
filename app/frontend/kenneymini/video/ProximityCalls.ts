import type { PeerMesh } from "../../framework/video/PeerMesh";
import { nearbyPlayers, PROXIMITY_EXIT } from "../core/Proximity";
import type { Roster } from "../core/Roster";
import type { Vec2 } from "../core/types";
import type { CallMode } from "./CallMode";

/** Proximity video: you're connected to whoever is standing near you. */
export class ProximityCalls implements CallMode {
  readonly leavable = false;
  private near = new Set<string>();
  private self: Vec2 = { x: 0, z: 0 };
  private roster: Roster | null = null;

  constructor(private readonly local: string, private readonly peers: PeerMesh) {
    peers.accepts = (username) => {
      const p = this.roster?.get(username);
      return !!p && Math.hypot(p.x - this.self.x, p.z - this.self.z) <= PROXIMITY_EXIT;
    };
  }

  rosterChanged(roster: Roster): void {
    this.roster = roster;
  }

  tick(self: Vec2, roster: Roster): void {
    this.self = self;
    this.roster = roster;
    const next = nearbyPlayers(self, this.local, roster, this.near);
    for (const name of next) {
      if (!this.near.has(name)) this.peers.connect(roster.get(name)?.username ?? name);
    }
    for (const name of this.near) {
      if (!next.has(name)) this.peers.disconnect(name, true);
    }
    this.near = next;
  }

  actionFor(): null {
    return null;
  }
  activate(): void {}
  handleSignal(): boolean {
    return false;
  }
  cableMessage(): void {}
  peerConnected(): void {}
  peerClosed(username: string): void {
    this.near.delete(username.toLowerCase());
  }
  lines(): [] {
    return [];
  }
  thread(): null {
    return null;
  }
  leave(): void {
    this.peers.disconnectAll(true);
    this.near.clear();
  }
}
