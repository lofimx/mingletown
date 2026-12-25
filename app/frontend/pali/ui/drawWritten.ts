import type { Written } from "../core/Writing";

/**
 * Puts a word into +el+ as it's written, furigana as <ruby> (with
 * parentheses where ruby isn't drawn), and marks its language.
 */
export function drawWritten(el: HTMLElement, { runs, lang }: Written): void {
  el.lang = lang;
  el.replaceChildren(...runNodes(runs));
}

export function runNodes(runs: Written["runs"]): Node[] {
  return runs.map(({ text, ruby }) => {
    if (ruby === null) return document.createTextNode(text);
    const element = document.createElement("ruby");
    const part = (tag: "rp" | "rt", content: string) => Object.assign(document.createElement(tag), { textContent: content });
    element.append(text, part("rp", "("), part("rt", ruby), part("rp", ")"));
    return element;
  });
}
