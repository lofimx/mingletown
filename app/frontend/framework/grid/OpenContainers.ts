const key = (x: number, z: number) => `${x},${z}`;

/**
 * Which containers on a map are open, and until when (ms since the epoch, as
 * the server's `opened` and `containers` messages say). Immutable.
 */
export class OpenContainers {
  static readonly none = new OpenContainers(new Map());

  private constructor(private readonly closesAt: ReadonlyMap<string, number>) {}

  opened(x: number, z: number, closesAt: number): OpenContainers {
    return new OpenContainers(new Map(this.closesAt).set(key(x, z), closesAt));
  }

  isOpen(x: number, z: number, now: number): boolean {
    return (this.closesAt.get(key(x, z)) ?? 0) > now;
  }

  /** Without those that have closed by +now+ (this, if none have). */
  closedBy(now: number): OpenContainers {
    const still = [...this.closesAt].filter(([, at]) => at > now);
    return still.length === this.closesAt.size ? this : new OpenContainers(new Map(still));
  }
}
