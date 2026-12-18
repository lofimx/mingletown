import type { Roster } from "../grid/Roster";
import type { Vec2 } from "../grid/types";

export const PROXIMITY_ENTER = 3; // cells: connect when this close
export const PROXIMITY_EXIT = 4; // cells: disconnect when this far (hysteresis avoids flapping)

/**
 * Who we should be connected to in proximity mode: others within ENTER cells,
 * plus anyone already connected who is still within EXIT cells.
 */
export function nearbyPlayers(self: Vec2, selfName: string, roster: Roster, current: ReadonlySet<string>): Set<string> {
  const next = new Set<string>();
  for (const p of roster.players()) {
    const name = p.username.toLowerCase();
    if (name === selfName.toLowerCase()) continue;
    const d = Math.hypot(p.x - self.x, p.z - self.z);
    if (d <= PROXIMITY_ENTER || (current.has(name) && d <= PROXIMITY_EXIT)) next.add(name);
  }
  return next;
}
