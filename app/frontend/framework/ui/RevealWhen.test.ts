// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { RevealWhen, conditionsHold } from "./RevealWhen";

describe("conditionsHold", () => {
  it("holds when every name=value pair matches the form's choices", () => {
    expect(conditionsHold("visibility=private", { visibility: "private" })).toBe(true);
    expect(conditionsHold("visibility=private access=password", { visibility: "private", access: "members" })).toBe(false);
    expect(conditionsHold("visibility=private access=password", { visibility: "private", access: "password" })).toBe(true);
    expect(conditionsHold("visibility=private", {})).toBe(false);
  });
});

describe("RevealWhen", () => {
  let form: HTMLFormElement;
  const radio = (name: string, value: string, checked = false) =>
    `<input type="radio" name="space[${name}]" value="${value}"${checked ? " checked" : ""}>`;

  beforeEach(() => {
    document.body.innerHTML = `<form>
      ${radio("visibility", "public", true)}${radio("visibility", "private")}
      <fieldset data-reveal-when="visibility=private">${radio("access", "members", true)}${radio("access", "password")}</fieldset>
      <div data-reveal-when="visibility=private access=password"><input type="password"></div>
      <div data-reveal-when="visibility=private access=password" data-reveal-keep id="kept"></div>
    </form>`;
    form = document.querySelector("form")!;
    RevealWhen.mount(document);
  });

  const hidden = () => [...form.querySelectorAll<HTMLElement>("[data-reveal-when]:not([data-reveal-keep])")].map((e) => e.hidden);
  const choose = (name: string, value: string) => {
    const input = form.querySelector<HTMLInputElement>(`input[name="space[${name}]"][value="${value}"]`)!;
    input.checked = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };

  it("hides what doesn't apply on load, and shows it as the choices change", () => {
    expect(hidden()).toEqual([true, true]);
    choose("visibility", "private");
    expect(hidden()).toEqual([false, true]);
    choose("access", "password");
    expect(hidden()).toEqual([false, false]);
    choose("visibility", "public");
    expect(hidden()).toEqual([true, true]);
  });

  it("never hides a part the server marked to keep (it has an error to show)", () => {
    expect(document.getElementById("kept")!.hidden).toBe(false);
  });

  it("keeps what was typed in a hidden field", () => {
    choose("visibility", "private");
    choose("access", "password");
    const input = form.querySelector<HTMLInputElement>("input[type=password]")!;
    input.value = "secret";
    choose("visibility", "public");
    expect(input.disabled).toBe(false);
    expect(input.value).toBe("secret");
  });
});
