/** Which lump to draw for one view of a sprite, and whether mirrored. */
export interface View {
  readonly lump: string;
  readonly flip: boolean;
}

/**
 * Sprite lumps by name, frame and rotation (pure): "PLAYA1" is PLAY's frame A
 * seen from the front; "PLAYA2A8" is rotation 2, and rotation 8 mirrored;
 * rotation 0 looks the same from everywhere.
 */
export class SpriteFrames {
  private readonly views = new Map<string, View[]>(); // "PLAYA" => rotations 0..8

  constructor(lumps: readonly string[]) {
    for (const lump of lumps) {
      if (lump.length < 6) continue;
      this.add(lump, lump.slice(0, 5), Number(lump[5]), false);
      if (lump.length >= 8) this.add(lump, lump.slice(0, 4) + lump[6], Number(lump[7]), true);
    }
  }

  has(sprite: string, frame: string): boolean {
    return this.views.has(sprite + frame);
  }

  /**
   * The view of +sprite+'s +frame+ for someone looking from angle
   * +towards+ (viewer to thing, radians anticlockwise from east) at a thing
   * facing +facing+, as Doom picks it.
   */
  pick(sprite: string, frame: string, towards = 0, facing = 0): View | null {
    const rotations = this.views.get(sprite + frame);
    if (!rotations) return null;
    if (rotations[0]) return rotations[0];
    const turn = Math.PI * 2;
    const rot = Math.floor((((towards - facing + (Math.PI / 8) * 9) % turn) + turn) % turn / (Math.PI / 4)) + 1;
    return rotations[rot] ?? rotations.find((v) => v) ?? null;
  }

  private add(lump: string, key: string, rotation: number, flip: boolean): void {
    if (!(rotation >= 0 && rotation <= 8)) return;
    const list = this.views.get(key) ?? [];
    list[rotation] = { lump, flip };
    this.views.set(key, list);
  }
}
