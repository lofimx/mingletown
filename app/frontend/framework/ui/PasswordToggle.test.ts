// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { PasswordToggle, toggleState } from "./PasswordToggle";

describe("toggleState", () => {
  it("names the button after what it will do", () => {
    expect(toggleState(false)).toEqual({ type: "password", label: "Show password" });
    expect(toggleState(true)).toEqual({ type: "text", label: "Hide password" });
  });
});

describe("PasswordToggle", () => {
  let form: HTMLFormElement;

  beforeEach(() => {
    document.body.innerHTML = `<form>
      <label for="new">New</label><input type="password" id="new" data-password-toggle autocomplete="new-password">
      <label for="confirm">Confirm</label><input type="password" id="confirm" data-password-toggle autocomplete="new-password">
      <input type="password" id="plain">
    </form>`;
    form = document.querySelector("form")!;
    PasswordToggle.mount(document);
  });

  const field = (id: string) => document.getElementById(id) as HTMLInputElement;
  const toggleFor = (id: string) => field(id).parentElement!.querySelector<HTMLButtonElement>("button")!;

  it("adds a named button inside each marked field, which starts hidden", () => {
    expect(toggleFor("new").getAttribute("aria-label")).toBe("Show password");
    expect(toggleFor("new").type).toBe("button");
    expect(field("new").parentElement!.classList).toContain("mt-password");
    expect(field("plain").parentElement).toBe(form);
    expect(field("new").type).toBe("password");
  });

  it("shows and hides only its own field", () => {
    toggleFor("new").click();
    expect(field("new").type).toBe("text");
    expect(toggleFor("new").getAttribute("aria-label")).toBe("Hide password");
    expect(field("confirm").type).toBe("password");
    toggleFor("new").click();
    expect(field("new").type).toBe("password");
  });

  it("hides every field again before the form is sent, keeping autocomplete", () => {
    toggleFor("new").click();
    form.dispatchEvent(new Event("submit"));
    expect(field("new").type).toBe("password");
    expect(toggleFor("new").getAttribute("aria-label")).toBe("Show password");
    expect(field("new").autocomplete).toBe("new-password");
  });

  it("mounting twice adds no second button", () => {
    PasswordToggle.mount(document);
    expect(field("new").parentElement!.querySelectorAll("button")).toHaveLength(1);
  });
});
