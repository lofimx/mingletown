import type { Announcer } from "./Announcer";

interface Note {
  readonly id: number;
  readonly text: string;
  readonly author: string;
  /** ms since the epoch */
  readonly at: number;
}

/** The map channel's `sign` message: a sign you read (Framework::SignNotes.read). */
interface Sign {
  readonly x: number;
  readonly z: number;
  readonly name: string;
  readonly text: string;
  /** A page on this site to go to from the sign (Framework::SignLink). */
  readonly link?: { readonly label: string; readonly path: string } | null;
  readonly dynamic: boolean;
  readonly note: Note | null;
  readonly can_write: boolean;
  readonly can_moderate: boolean;
  readonly history: readonly Note[];
}

const MAX_CHARS = 500;

/** When a note was written: the time today, else the date and time. */
export function noteTime(at: number, now = Date.now()): string {
  const d = new Date(at);
  const sameDay = d.toDateString() === new Date(now).toDateString();
  return sameDay ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/**
 * A sign, read with the action button: a modal dialog styled by the world
 * ("kt-sign", "km-sign"). Shows the sign's own text, its link (a page on
 * this site) if it has one, and, on dynamic signs, the newest note, a box
 * for claimed names to pin a new one, and for
 * moderators a Clear button and earlier notes to put back. Text is always
 * set as text, never HTML. Escape or Close returns focus to the world.
 */
export class SignDialog {
  private readonly dialog: HTMLDialogElement;
  private sign: Sign | null = null;
  private error: HTMLElement | null = null;
  /** The sign's text is on the page, at x, z: a world may draw it its own way (words to look up). */
  onText: (text: HTMLElement, at: { readonly x: number; readonly z: number }) => void = () => {};

  constructor(
    host: HTMLElement,
    private readonly prefix: string,
    private readonly perform: (action: string, data: Record<string, unknown>) => void,
    private readonly announcer: Announcer,
  ) {
    this.dialog = document.createElement("dialog");
    this.dialog.className = `mt-sign ${prefix}-sign`;
    this.dialog.setAttribute("aria-labelledby", `${prefix}-sign-title`);
    this.dialog.dataset.testid = "sign";
    this.dialog.addEventListener("close", () => (this.sign = null));
    host.append(this.dialog);
  }

  /** Handles the map channel's sign messages; false for anything else. */
  receive(msg: Record<string, unknown>): boolean {
    switch (msg.type) {
      case "sign":
        this.sign = msg as unknown as Sign;
        this.render();
        if (!this.dialog.open) this.dialog.showModal();
        return true;
      case "sign_note":
        if (this.showing(msg)) this.noteChanged(msg.note as Note);
        return true;
      case "sign_refused":
        if (this.showing(msg) && this.error) {
          this.error.textContent = msg.message as string;
          this.error.hidden = false;
        }
        return true;
    }
    return false;
  }

  private showing(msg: Record<string, unknown>): boolean {
    return !!this.sign && this.sign.x === msg.x && this.sign.z === msg.z;
  }

  private noteChanged(note: Note): void {
    const sign = this.sign!;
    const history = note.text && sign.can_moderate ? [note, ...sign.history.filter((n) => n.id !== note.id)] : sign.history;
    this.sign = { ...sign, note: note.text ? note : null, history };
    // Keep someone else's half-written note; clear the box once yours is pinned.
    const draft = this.dialog.querySelector("textarea")?.value ?? "";
    this.render();
    const box = this.dialog.querySelector("textarea");
    if (box && draft.trim() !== note.text) box.value = draft;
    this.announcer.say(note.text ? `New note on the ${this.noun}: ${note.text}` : `The note on the ${this.noun} was cleared.`);
  }

  private get noun(): string {
    return (this.sign?.name ?? "sign").toLowerCase();
  }

  /** Rebuilds the contents, keeping focus on the same control (or Close). */
  private render(): void {
    const active = document.activeElement;
    const focusedId = active instanceof HTMLElement && this.dialog.contains(active) ? active.id || "-" : null;
    this.build();
    if (focusedId === null) return;
    (this.dialog.querySelector<HTMLElement>(`[id="${focusedId}"]`) ?? this.dialog.querySelector<HTMLElement>(".mt-sign__close"))?.focus();
  }

  private build(): void {
    const sign = this.sign!;
    const p = this.prefix;
    const title = el("h2", "mt-sign__title", sign.name);
    title.id = `${p}-sign-title`;
    const text = el("p", "mt-sign__text", sign.text || (sign.dynamic ? "" : `The ${this.noun} is blank.`));
    const parts: HTMLElement[] = [title];
    if (text.textContent) parts.push(text);
    const link = sign.link;
    if (link && typeof link.label === "string" && link.label && onThisSite(link.path)) {
      const a = document.createElement("a");
      a.href = link.path;
      a.textContent = link.label;
      const line = el("p", "mt-sign__link");
      line.append(a);
      parts.push(line);
    }
    if (sign.dynamic) parts.push(this.noteSection(sign));

    const close = el("form", "mt-sign__actions");
    close.setAttribute("method", "dialog");
    const button = el("button", `${p}-button mt-sign__close`, "Close");
    button.id = `${p}-sign-close`;
    (button as HTMLButtonElement).type = "submit";
    close.append(button);
    parts.push(close);
    this.dialog.replaceChildren(...parts);
    this.onText(text, sign);
    button.autofocus = text.querySelector("button") !== null; // you came to read it, not to press its first word
  }

  private noteSection(sign: Sign): HTMLElement {
    const p = this.prefix;
    const section = el("section", "mt-sign__notes");
    section.setAttribute("aria-label", "Note");
    if (sign.note) {
      section.append(el("p", "mt-sign__note", sign.note.text), el("p", "mt-sign__byline", `${sign.note.author}, ${noteTime(sign.note.at)}`));
      if (sign.can_moderate) {
        const clear = el("button", `${p}-button mt-sign__small`, "Clear note") as HTMLButtonElement;
        clear.type = "button";
        clear.dataset.signClear = "";
        clear.id = `${p}-sign-clear`;
        clear.addEventListener("click", () => this.perform("clear_sign", { x: sign.x, z: sign.z }));
        section.append(clear);
      }
    } else {
      section.append(el("p", "mt-sign__note-empty", "No note yet."));
    }

    this.error = null;
    if (sign.can_write) section.append(this.writeForm(sign));
    else section.append(el("p", "mt-sign__hint", "Claim your name in Account settings to write notes."));
    if (sign.can_moderate && sign.history.length) section.append(this.history(sign));
    return section;
  }

  private writeForm(sign: Sign): HTMLElement {
    const p = this.prefix;
    const form = el("form", "mt-sign__write") as HTMLFormElement;
    const id = `${p}-sign-note`;
    const label = el("label", "", "Your note (replaces this one)") as HTMLLabelElement;
    label.htmlFor = id;
    const box = document.createElement("textarea");
    box.id = id;
    box.rows = 3;
    box.maxLength = MAX_CHARS;
    box.required = true;
    box.className = "mt-sign__box";
    const error = el("p", "mt-sign__error", "");
    error.setAttribute("role", "alert");
    error.id = `${id}-error`;
    error.hidden = true;
    box.setAttribute("aria-describedby", error.id);
    this.error = error;
    const submit = el("button", `${p}-button`, "Pin note") as HTMLButtonElement;
    submit.id = `${id}-pin`;
    submit.type = "submit";
    form.append(label, box, error, submit);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      error.hidden = true;
      this.perform("write_sign", { x: sign.x, z: sign.z, text: box.value });
    });
    return form;
  }

  private history(sign: Sign): HTMLElement {
    const details = el("details", "mt-sign__history");
    details.append(el("summary", "", `Earlier notes (${sign.history.length})`));
    const list = el("ol", "");
    for (const note of sign.history) {
      const item = el("li", "");
      const putBack = el("button", `${this.prefix}-button mt-sign__small`, "Put back") as HTMLButtonElement;
      putBack.type = "button";
      putBack.dataset.signRestore = String(note.id);
      putBack.setAttribute("aria-label", `Put back ${note.author}'s note: ${note.text}`);
      putBack.addEventListener("click", () => this.perform("restore_sign", { x: sign.x, z: sign.z, id: note.id }));
      item.append(el("p", "mt-sign__note", note.text), el("p", "mt-sign__byline", `${note.author}, ${noteTime(note.at)}`), putBack);
      list.append(item);
    }
    details.append(list);
    return details;
  }
}

/** A path on this site ("/…"), never another site ("//host", "/\\host"), as the server checks (LocalPath). */
function onThisSite(path: unknown): path is string {
  return typeof path === "string" && /^\/(?![/\\])[^\s\\]*$/.test(path);
}

function el(tag: string, className: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}
