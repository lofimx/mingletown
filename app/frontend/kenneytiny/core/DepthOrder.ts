/**
 * Back-to-front drawing order for things standing on the map: further north
 * (smaller z) first, so whatever is further south is drawn over it. People
 * come after objects on the same row, and objects keep their map order (a
 * table drawn after its stool).
 */
export function depthOrder<T extends { readonly z: number }>(objects: readonly T[], people: readonly T[]): T[] {
  const tagged = [
    ...objects.map((item, i) => ({ item, layer: 0, i })),
    ...people.map((item, i) => ({ item, layer: 1, i })),
  ];
  tagged.sort((a, b) => a.item.z - b.item.z || a.layer - b.layer || a.i - b.i);
  return tagged.map((t) => t.item);
}

/** How an object is drawn (Kenneytiny::Catalogue::LAYERS). */
export type Layer = "flat" | "standing" | "overhead";

/**
 * The full drawing order: flat objects (rugs, flowers, water) under
 * everyone, then standing objects and people back to front (depthOrder),
 * then overhead objects (archway tops, tree tops) over everyone.
 */
export function drawOrder<T extends { readonly z: number; readonly layer: Layer }, P extends { readonly z: number }>(
  objects: readonly T[],
  people: readonly P[],
): (T | P)[] {
  const on = (layer: Layer) => objects.filter((o) => o.layer === layer);
  return [...on("flat"), ...depthOrder<T | P>(on("standing"), people), ...on("overhead")];
}
