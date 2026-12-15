import type { PeerMesh } from "../../framework/video/PeerMesh";
import type { Roster } from "../core/Roster";
import type { CallMode } from "./CallMode";

/** Room-wide call (Meeting Room): everyone on the map is connected to everyone. */
export class RoomCall implements CallMode {
  readonly leavable = false;
  private roster: Roster | null = null;

  constructor(private readonly local: string, private readonly peers: PeerMesh) {
    peers.accepts = (username) => this.roster?.has(username) ?? false;
  }

  rosterChanged(roster: Roster): void {
    this.roster = roster;
    for (const p of roster.players()) {
      if (p.username.toLowerCase() !== this.local.toLowerCase()) this.peers.connect(p.username);
    }
    for (const username of this.peers.usernames()) {
      if (!roster.has(username)) this.peers.disconnect(username, false);
    }
  }

  tick(): void {}
  actionFor(): null {
    return null;
  }
  activate(): void {}
  handleSignal(): boolean {
    return false;
  }
  cableMessage(): void {}
  peerConnected(): void {}
  peerClosed(): void {}
  lines(): [] {
    return [];
  }
  thread(): null {
    return null;
  }
  leave(): void {
    this.peers.disconnectAll(true);
  }
}
