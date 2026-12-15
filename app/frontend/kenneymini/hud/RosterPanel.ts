import type { PlayerState } from "../core/types";
import { cellOf } from "../core/types";

/** "N online" plus a list of who's on this map. */
export class RosterPanel {
  constructor(
    private readonly count: HTMLElement,
    private readonly list: HTMLElement,
  ) {}

  render(players: readonly PlayerState[], self: string): void {
    this.count.textContent = `${players.length} online`;
    this.list.replaceChildren(
      ...players.map((p) => {
        const li = document.createElement("li");
        li.textContent = p.username;
        li.dataset.username = p.username;
        li.dataset.cell = cellOf(p);
        if (p.username.toLowerCase() === self.toLowerCase()) li.classList.add("km-roster__self");
        return li;
      }),
    );
  }
}
