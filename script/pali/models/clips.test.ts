import { describe, expect, it } from "vitest";
import { GESTURES, animalClips, birdClips, cycle, quat, turn, type Clip } from "./clips.ts";

function rotate(q: readonly number[], v: readonly [number, number, number]): number[] {
  const [x, y, z, w] = q;
  const [vx, vy, vz] = v;
  // v' = q v q*
  const ix = w * vx + y * vz - z * vy, iy = w * vy + z * vx - x * vz, iz = w * vz + x * vy - y * vx, iw = -x * vx - y * vy - z * vz;
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
}

function wellFormed(clip: Clip): void {
  for (const t of clip.tracks) {
    const width = t.path === "rotation" ? 4 : 3;
    expect(t.values.length).toBe(t.times.length * width);
    for (let i = 1; i < t.times.length; i++) expect(t.times[i]).toBeGreaterThan(t.times[i - 1]);
    if (t.path === "rotation") {
      for (let i = 0; i < t.values.length; i += 4) expect(Math.hypot(...t.values.slice(i, i + 4))).toBeCloseTo(1);
    }
  }
}

describe("quat", () => {
  it("matches Kenney's idle: the left arm (at +x) lowered about 45°", () => {
    expect(rotate(quat([0, 0, -0.78]), [1, 0, 0])[1]).toBeCloseTo(-Math.sin(0.78));
  });

  it("turning a quarter about y swings the right arm (at -x) to point ahead (+z)", () => {
    const v = rotate(quat([0, Math.PI / 2, 0]), [-1, 0, 0]);
    expect(v[0]).toBeCloseTo(0);
    expect(v[2]).toBeCloseTo(1);
  });

  it("applies z first, then y, then x (three.js's XYZ)", () => {
    // Raise the right arm (z), then swing it forward (y): it points ahead and up.
    const v = rotate(quat([0, Math.PI / 2, -0.5]), [-1, 0, 0]);
    expect(v[1]).toBeGreaterThan(0.4);
    expect(v[2]).toBeGreaterThan(0.8);
  });
});

describe("turn", () => {
  it("keeps neighbouring quaternions on the same side, so nothing spins the long way", () => {
    const t = turn("head", [[0, [0, 0, 0]], [1, [0, 3, 0]], [2, [0, 3.3, 0]]]);
    for (let k = 4; k < t.values.length; k += 4) {
      const dot = [0, 1, 2, 3].reduce((s, i) => s + t.values[k + i] * t.values[k - 4 + i], 0);
      expect(dot).toBeGreaterThan(0);
    }
  });
});

describe("cycle", () => {
  it("ends where it began, so a loop has no jump", () => {
    const keys = cycle(1, 4, (p) => p);
    expect(keys.map(([t]) => t)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(keys[4][1]).toBe(keys[0][1]);
  });
});

describe("clips", () => {
  it("the four gestures are well formed and start and end at rest", () => {
    expect(GESTURES.map((c) => c.name)).toEqual(["point", "bow", "give", "beckon"]);
    for (const clip of GESTURES) {
      wellFormed(clip);
      for (const t of clip.tracks) expect(t.values.slice(0, 4)).toEqual(t.values.slice(-4));
    }
  });

  it("animals and birds get idle, walk and graze, all well formed", () => {
    const four = animalClips({ legs: ["a", "b", "c", "d"], body: "body", head: "head", tail: "tail", bodyY: 0.3, stride: 0.5, pace: 0.6 });
    const bird = birdClips({ body: "body", head: "head", legs: ["l", "r"], bodyY: 0.1 });
    for (const set of [four, bird]) {
      expect(set.map((c) => c.name)).toEqual(["idle", "walk", "graze"]);
      set.forEach(wellFormed);
    }
  });
});
