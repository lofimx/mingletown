// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { Announcer } from "./Announcer";
import { SignDialog } from "./SignDialog";

const sign = (extra: Record<string, unknown> = {}) => ({
  type: "sign", x: 2, z: 3, name: "Signpost", text: "Leave a note!", dynamic: true, note: null,
  can_write: true, can_moderate: false, history: [], ...extra,
});
const note = (id: number, text: string, author = "Rae") => ({ id, text, author, at: Date.parse("2026-12-19T12:00:00Z") });

describe("SignDialog", () => {
  let host: HTMLElement;
  let sent: [string, Record<string, unknown>][];
  let dialog: SignDialog;
  const el = () => host.querySelector("dialog")!;

  beforeEach(() => {
    document.body.innerHTML = "";
    host = document.createElement("div");
    document.body.append(host);
    sent = [];
    // jsdom has no showModal: open it the plain way.
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
    dialog = new SignDialog(host, "kt", (action, data) => sent.push([action, data]), new Announcer(host));
  });

  it("opens on a sign: its name, its text as lines, never as HTML", () => {
    expect(dialog.receive(sign({ dynamic: false, can_write: false, text: "<b>Hi</b>\nthere" }))).toBe(true);
    expect(el().open).toBe(true);
    expect(el().classList).toContain("kt-sign");
    expect(el().querySelector("h2")!.textContent).toBe("Signpost");
    expect(el().querySelector(".mt-sign__text")!.textContent).toBe("<b>Hi</b>\nthere");
    expect(el().querySelector("b")).toBeNull();
    expect(el().querySelector("textarea")).toBeNull();
  });

  it("shows a sign's link as a real link, after its text", () => {
    dialog.receive(sign({ dynamic: false, can_write: false, text: "Elsewhere:", link: { label: "Choose a world", path: "/worlds" } }));
    const link = el().querySelector<HTMLAnchorElement>(".mt-sign__link a")!;
    expect(link.textContent).toBe("Choose a world");
    expect(link.getAttribute("href")).toBe("/worlds");
    expect(el().querySelector(".mt-sign__text")!.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("a world may draw the text its own way; then opening starts at Close, not in the text", () => {
    dialog.onText = (text, at) => text.replaceChildren(Object.assign(document.createElement("button"), { textContent: `${at.x},${at.z}` }));
    dialog.receive(sign({ dynamic: false, can_write: false }));
    expect(el().querySelector(".mt-sign__text button")!.textContent).toBe("2,3");
    expect(el().querySelector<HTMLButtonElement>(".mt-sign__close")!.autofocus).toBe(true);
    dialog.onText = () => {};
    dialog.receive(sign({ dynamic: false, can_write: false }));
    expect(el().querySelector<HTMLButtonElement>(".mt-sign__close")!.autofocus).toBe(false);
  });

  it("never links off the site, whatever arrives", () => {
    for (const path of ["https://example.com", "//example.com", "/\\example.com", "javascript:alert(1)"]) {
      dialog.receive(sign({ dynamic: false, can_write: false, link: { label: "Go", path } }));
      expect(el().querySelector(".mt-sign__link")).toBeNull();
    }
  });

  it("a blank static sign says so", () => {
    dialog.receive(sign({ dynamic: false, can_write: false, text: "" }));
    expect(el().querySelector(".mt-sign__text")!.textContent).toBe("The signpost is blank.");
  });

  it("a dynamic sign shows its note, and claimed names pin a new one", () => {
    dialog.receive(sign({ note: note(1, "Lunch?") }));
    expect(el().querySelector(".mt-sign__note")!.textContent).toBe("Lunch?");
    expect(el().querySelector(".mt-sign__byline")!.textContent).toMatch(/^Rae, /);
    const text = el().querySelector("textarea")!;
    expect(el().querySelector(`label[for="${text.id}"]`)!.textContent).toBe("Your note (replaces this one)");
    text.value = "Yes!";
    el().querySelector<HTMLFormElement>("form.mt-sign__write")!.requestSubmit();
    expect(sent).toEqual([["write_sign", { x: 2, z: 3, text: "Yes!" }]]);
  });

  it("unclaimed names are told how to write", () => {
    dialog.receive(sign({ can_write: false }));
    expect(el().querySelector(".mt-sign__note-empty")!.textContent).toBe("No note yet.");
    expect(el().textContent).toContain("Claim your name in Account settings to write notes.");
  });

  it("a new note for the open sign replaces the shown one and clears the box; others are ignored", () => {
    dialog.receive(sign());
    el().querySelector("textarea")!.value = "Yes!";
    dialog.receive({ type: "sign_note", x: 2, z: 3, note: note(2, "Yes!") });
    expect(el().querySelector(".mt-sign__note")!.textContent).toBe("Yes!");
    expect(el().querySelector("textarea")!.value).toBe("");
    dialog.receive({ type: "sign_note", x: 9, z: 9, note: note(3, "elsewhere") });
    expect(el().querySelector(".mt-sign__note")!.textContent).toBe("Yes!");
  });

  it("someone else's note keeps your draft and your focus", () => {
    dialog.receive(sign());
    const box = el().querySelector("textarea")!;
    box.value = "half written";
    box.focus();
    dialog.receive({ type: "sign_note", x: 2, z: 3, note: note(5, "Bo was here", "Bo") });
    expect(el().querySelector("textarea")!.value).toBe("half written");
    expect(document.activeElement).toBe(el().querySelector("textarea"));
  });

  it("a refusal is shown as an alert by the box", () => {
    dialog.receive(sign());
    dialog.receive({ type: "sign_refused", x: 2, z: 3, message: "Write something first." });
    const error = el().querySelector<HTMLElement>("[role=alert]")!;
    expect([error.hidden, error.textContent]).toEqual([false, "Write something first."]);
  });

  it("moderators clear the note and put earlier ones back", () => {
    dialog.receive(sign({ can_moderate: true, note: note(2, "rude"), history: [note(2, "rude"), note(1, "first")] }));
    el().querySelector<HTMLButtonElement>("[data-sign-clear]")!.click();
    expect(sent.at(-1)).toEqual(["clear_sign", { x: 2, z: 3 }]);
    const putBack = el().querySelectorAll<HTMLButtonElement>("[data-sign-restore]");
    expect(putBack[1].getAttribute("aria-label")).toBe("Put back Rae's note: first");
    putBack[1].click();
    expect(sent.at(-1)).toEqual(["restore_sign", { x: 2, z: 3, id: 1 }]);

    dialog.receive({ type: "sign_note", x: 2, z: 3, note: { ...note(3, ""), author: "Owner" } });
    expect(el().querySelector(".mt-sign__note-empty")!.textContent).toBe("No note yet.");
  });

  it("ignores other messages", () => {
    expect(dialog.receive({ type: "found" })).toBe(false);
  });
});
