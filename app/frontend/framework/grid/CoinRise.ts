/** How long a found coin shows over its container, in ms. */
export const COIN_MS = 1600;
const RISE_MS = 1000;
const HEIGHT = 0.9; // cells (or metres) at the top of the rise

/**
 * A found coin rises from its container and fades out: how high it is and how
 * opaque, +elapsed+ ms after it was found, or null once it's gone. With
 * reduced motion it doesn't move: it shows halfway up, then goes.
 */
export function coinRise(elapsed: number, reducedMotion: boolean): { rise: number; alpha: number } | null {
  if (elapsed < 0 || elapsed >= COIN_MS) return null;
  if (reducedMotion) return { rise: HEIGHT / 2, alpha: 1 };
  const t = Math.min(1, elapsed / RISE_MS);
  const eased = 1 - (1 - t) ** 3;
  const alpha = elapsed <= RISE_MS ? 1 : 1 - (elapsed - RISE_MS) / (COIN_MS - RISE_MS);
  return { rise: HEIGHT * eased, alpha };
}
