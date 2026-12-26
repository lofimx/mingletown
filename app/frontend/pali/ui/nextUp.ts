import type { Token } from "../core/Conversation";
import type { Next } from "../core/Journal";
import { el } from "./sheet";

/** The pictures of who or what comes next: people's portraits, and things. */
export function nextPictures(next: Next, assetsUrl: string, size: number): HTMLImageElement[] {
  const sources = [...next.people.map((p) => `characters/previews/${p.id}.png`), ...next.things.map((t) => t.picture)];
  return sources.map((src) => el("img", { src: `${assetsUrl}/${src}`, alt: "", width: size, height: size }));
}

/**
 * Words in the place's own language with their English for screen readers
 * (whose voice is English), or the English alone. +draw+ makes each word;
 * by default, plain text.
 */
export function inBoth(words: readonly Token[], english: string, lang: string, draw: (word: Token) => Node = (w) => document.createTextNode(w.text)): Node[] {
  if (words.length === 0) return [document.createTextNode(english)];
  return [el("span", { lang }, ...words.map(draw)), el("span", { className: "mt-sr-only", textContent: ` (${english})` })];
}
