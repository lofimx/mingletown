import type { PlayerState } from "./types";

/** Immutable set of players on the map, keyed case-insensitively by name. */
export class Roster {
  private constructor(private readonly byKey: ReadonlyMap<string, PlayerState>) {}

  static empty(): Roster {
    return new Roster(new Map());
  }

  static of(players: readonly PlayerState[]): Roster {
    return players.reduce((r, p) => r.with(p), Roster.empty());
  }

  with(player: PlayerState): Roster {
    const next = new Map(this.byKey);
    next.set(keyOf(player.username), player);
    return new Roster(next);
  }

  without(username: string): Roster {
    if (!this.has(username)) return this;
    const next = new Map(this.byKey);
    next.delete(keyOf(username));
    return new Roster(next);
  }

  /** Updates a known player's position; unknown names are ignored. */
  moved(username: string, x: number, z: number, facing: number): Roster {
    const current = this.get(username);
    return current ? this.with({ ...current, x, z, facing }) : this;
  }

  has(username: string): boolean {
    return this.byKey.has(keyOf(username));
  }

  get(username: string): PlayerState | undefined {
    return this.byKey.get(keyOf(username));
  }

  get size(): number {
    return this.byKey.size;
  }

  /** Who is in `next` but not here (joined), and here but not in `next` (left), by display name. */
  changesTo(next: Roster): { joined: string[]; left: string[] } {
    return {
      joined: next.players().filter((p) => !this.has(p.username)).map((p) => p.username),
      left: this.players().filter((p) => !next.has(p.username)).map((p) => p.username),
    };
  }

  players(): PlayerState[] {
    return [...this.byKey.values()].sort((a, b) => a.username.localeCompare(b.username));
  }
}

function keyOf(username: string): string {
  return username.toLowerCase();
}
