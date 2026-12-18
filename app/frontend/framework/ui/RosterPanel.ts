import type { PlayerState } from "../grid/types";
import { cellOf } from "../grid/types";
import type { PlayerAction } from "../video/CallMode";

const ACTION_LABEL: Record<PlayerAction, string> = { call: "Call", join: "Join", "in-call": "On call" };

interface Row {
  readonly li: HTMLLIElement;
  action: PlayerAction | null;
}

/**
 * "N online" plus who's on this map ("Name (you)" for you), with Call/Join
 * buttons in click-to-call maps. Classes are the world's: <prefix>-roster__self,
 * __action and __badge (e.g. kt-roster__action).
 *
 * Rows are keyed by player and updated in place: a row is created when a
 * player arrives and removed when they leave, never rebuilt on movement. That
 * keeps keyboard focus on its buttons, and keeps DOM references stable for
 * assistive tech and tests.
 */
export class RosterPanel {
  onAction: (username: string) => void = () => {};
  private readonly rows = new Map<string, Row>();

  constructor(
    private readonly count: HTMLElement,
    private readonly list: HTMLElement,
    /** The world's CSS prefix, e.g. "kt". */
    private readonly prefix: string,
  ) {}

  render(players: readonly PlayerState[], self: string, actionFor: (username: string) => PlayerAction | null = () => null): void {
    const countText = `${players.length} online`;
    if (this.count.textContent !== countText) this.count.textContent = countText;

    const present = new Set<string>();
    players.forEach((p, index) => {
      const key = p.username.toLowerCase();
      present.add(key);
      const row = this.rows.get(key) ?? this.addRow(p, key === self.toLowerCase());
      const cell = cellOf(p);
      if (row.li.dataset.cell !== cell) row.li.dataset.cell = cell;
      this.updateAction(row, p.username, actionFor(p.username));
      if (this.list.children[index] !== row.li) this.list.insertBefore(row.li, this.list.children[index] ?? null);
    });

    for (const [key, row] of this.rows) {
      if (!present.has(key)) {
        row.li.remove();
        this.rows.delete(key);
      }
    }
  }

  private addRow(p: PlayerState, isSelf: boolean): Row {
    const li = document.createElement("li");
    li.dataset.username = p.username;
    if (isSelf) li.classList.add(`${this.prefix}-roster__self`);
    const name = document.createElement("span");
    name.textContent = isSelf ? `${p.username} (you)` : p.username;
    li.append(name);
    const row: Row = { li, action: null };
    this.rows.set(p.username.toLowerCase(), row);
    return row;
  }

  private updateAction(row: Row, username: string, action: PlayerAction | null): void {
    if (row.action === action) return;
    row.action = action;
    row.li.querySelector(`.${this.prefix}-roster__action, .${this.prefix}-roster__badge`)?.remove();
    if (action === "in-call") {
      const badge = document.createElement("span");
      badge.className = `${this.prefix}-roster__badge`;
      badge.textContent = ACTION_LABEL[action];
      row.li.append(badge);
    } else if (action) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `${this.prefix}-roster__action`;
      button.textContent = ACTION_LABEL[action];
      button.setAttribute("aria-label", `${ACTION_LABEL[action]} ${username}`);
      button.addEventListener("click", () => this.onAction(username));
      row.li.append(button);
    }
  }
}
