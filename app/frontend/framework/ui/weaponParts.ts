import { reachWords, toHitWords, type StatWords, type Weapon } from "../grid/Weapons";
import { icon, type IconName } from "./icons";

/** A weapon's stats (to hit, reach), each an icon and short text for the eye, words for screen readers. */
export function weaponStats(w: Weapon): HTMLElement[] {
  return [stat("target", toHitWords(w.toHit)), stat("reach", reachWords(w.reach))].filter((s) => s !== null);
}

/** An icon and short text for the eye, ", words" for screen readers. */
export function stat(name: IconName, words: StatWords | null): HTMLElement | null {
  if (!words) return null;
  const span = el("span", "mt-inventory__stat");
  const short = el("span", "", words.short);
  short.setAttribute("aria-hidden", "true");
  span.append(icon(name), short, el("span", "mt-sr-only", `, ${words.long}`));
  return span;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
