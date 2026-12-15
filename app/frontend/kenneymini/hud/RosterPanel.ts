import type { PlayerState } from "../core/types";
import { cellOf } from "../core/types";
import type { PlayerAction } from "../video/CallMode";

const ACTION_LABEL: Record<PlayerAction, string> = { call: "Call", join: "Join", "in-call": "On call" };

/** "N online" plus who's on this map, with Call/Join buttons in click-to-call maps. */
export class RosterPanel {
  onAction: (username: string) => void = () => {};
  private rendered = "";

  constructor(
    private readonly count: HTMLElement,
    private readonly list: HTMLElement,
  ) {}

  render(players: readonly PlayerState[], self: string, actionFor: (username: string) => PlayerAction | null = () => null): void {
    // Skip identical re-renders: the roster is refreshed on every cable message,
    // and rebuilding the list would steal focus and hover from its buttons.
    const signature = JSON.stringify(players.map((p) => [p.username, cellOf(p), actionFor(p.username)]));
    if (signature === this.rendered) return;
    this.rendered = signature;
    this.count.textContent = `${players.length} online`;
    this.list.replaceChildren(
      ...players.map((p) => {
        const li = document.createElement("li");
        li.dataset.username = p.username;
        li.dataset.cell = cellOf(p);
        const name = document.createElement("span");
        name.textContent = p.username;
        li.append(name);
        if (p.username.toLowerCase() === self.toLowerCase()) li.classList.add("km-roster__self");
        const action = actionFor(p.username);
        if (action === "in-call") {
          const badge = document.createElement("span");
          badge.className = "km-roster__badge";
          badge.textContent = ACTION_LABEL[action];
          li.append(badge);
        } else if (action) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "km-roster__action";
          button.textContent = ACTION_LABEL[action];
          button.setAttribute("aria-label", `${ACTION_LABEL[action]} ${p.username}`);
          button.addEventListener("click", () => this.onAction(p.username));
          li.append(button);
        }
        return li;
      }),
    );
  }
}
