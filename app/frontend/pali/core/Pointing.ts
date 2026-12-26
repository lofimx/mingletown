/** A body as it's seen: its feet and the top of its head, on the screen. */
export interface Seen {
  readonly feet: readonly [x: number, y: number];
  readonly top: readonly [x: number, y: number];
}

const LEAST = 44; // px: how wide and tall anyone is to a finger, however small they look
const MARGIN = 10; // px round them

/** Who's under the pointer: the nearest of +bodies+ whose body, with a margin, it's on. */
export function pointedAt<T>(bodies: readonly { readonly who: T; readonly seen: Seen }[], x: number, y: number): T | null {
  const near = bodies.flatMap(({ who, seen }) => {
    const height = Math.abs(seen.feet[1] - seen.top[1]);
    const middle = [(seen.feet[0] + seen.top[0]) / 2, (seen.feet[1] + seen.top[1]) / 2];
    const across = Math.max(LEAST, height * 0.7) / 2 + MARGIN, up = Math.max(LEAST, height) / 2 + MARGIN;
    const dx = Math.abs(x - middle[0]) / across, dy = Math.abs(y - middle[1]) / up;
    return dx <= 1 && dy <= 1 ? [{ who, away: Math.hypot(dx, dy) }] : [];
  });
  return near.sort((a, b) => a.away - b.away)[0]?.who ?? null;
}
