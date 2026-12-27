/** A modal sheet (pali.css): a native dialog named by its title, with a heading row. */
export function sheet(host: HTMLElement, id: string, title: string): { dialog: HTMLDialogElement; heading: HTMLHeadingElement } {
  const dialog = document.createElement("dialog");
  dialog.className = `pl-sheet pl-shop pl-shop--${id}`;
  dialog.dataset.testid = id;
  dialog.setAttribute("aria-labelledby", `pl-${id}-title`);
  const heading = el("h2", { id: `pl-${id}-title`, className: "pl-sheet__title", textContent: title });
  dialog.append(heading);
  host.append(dialog);
  return { dialog, heading };
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

export function button(text: string, onClick: () => void, quiet = false): HTMLButtonElement {
  const b = el("button", { type: "button", className: quiet ? "pl-button pl-button--quiet" : "pl-button", textContent: text });
  b.addEventListener("click", onClick);
  return b;
}

/** Says +element+ in French, as controls in the dream realm are; its English is its tooltip. */
export function inFrench<E extends HTMLElement>(element: E, english: string): E {
  element.lang = "fr";
  element.title = english;
  return element;
}

/** A button in French. */
export const bouton = (french: string, english: string, onClick: () => void, quiet = false): HTMLButtonElement => inFrench(button(french, onClick, quiet), english);

/** A polite line of news at the foot of a sheet. */
export function statusLine(): HTMLParagraphElement {
  const p = el("p", { className: "pl-shop__status" });
  p.setAttribute("role", "status");
  return p;
}

/** English, folded away until it's wanted. */
export function inEnglish(text: string): HTMLDetailsElement {
  return el("details", { className: "pl-shop__english" }, el("summary", { textContent: "In English" }), el("p", { textContent: text }));
}
