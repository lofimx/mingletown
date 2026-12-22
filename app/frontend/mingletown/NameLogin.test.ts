// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KnownNames, looksLikeName, NameLogin } from "./NameLogin";

const FORM = `
  <form action="/session" method="post" data-name-claim-url="/api/name_claim">
    <label for="username">Name</label><input id="username" name="username">
    <div data-testid="login-password" hidden><label for="password">Password</label><input id="password" name="password" type="password"></div>
    <p role="alert" data-testid="login-error"></p>
    <p role="status" data-testid="login-status"></p>
    <input type="submit" value="Enter">
  </form>`;

describe("looksLikeName", () => {
  it("is 2 to 20 letters, digits, _ or -", () => {
    expect([looksLikeName("Mo"), looksLikeName(" mo "), looksLikeName("m"), looksLikeName("no spaces"), looksLikeName("a".repeat(21))]).toEqual([true, true, false, false, false]);
  });
});

describe("KnownNames", () => {
  it("remembers names in storage, case-blind", () => {
    const names = new KnownNames(localStorage);
    names.add("Mo");
    expect([names.has("MO"), new KnownNames(localStorage).has("mo"), names.has("Lena")]).toEqual([true, true, false]);
    names.remove("mO");
    expect(names.has("mo")).toBe(false);
  });

  it("shrugs off a broken store", () => {
    localStorage.setItem(KnownNames.KEY, "{nope");
    expect(new KnownNames(localStorage).has("mo")).toBe(false);
  });
});

describe("NameLogin", () => {
  let form: HTMLFormElement;
  let claimed: Set<string>;
  let asked: string[];
  let answer: (() => void)[];
  let held: boolean;
  let submitted: number;

  const $ = (id: string) => form.querySelector<HTMLElement>(`[data-testid=${id}]`)!;
  const name = () => form.querySelector<HTMLInputElement>("[name=username]")!;
  const password = () => form.querySelector<HTMLInputElement>("[name=password]")!;
  const type = (value: string) => {
    name().value = value;
    name().dispatchEvent(new Event("input", { bubbles: true }));
  };
  const enter = () => form.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true }));
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(300);
    answer.splice(0).forEach((f) => f());
    await vi.advanceTimersByTimeAsync(0);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    document.body.innerHTML = FORM;
    form = document.querySelector("form")!;
    claimed = new Set(["mo"]);
    asked = [];
    answer = [];
    held = false;
    submitted = 0;
    form.submit = () => void submitted++;
    const fetcher = (url: string) => {
      const n = new URL(url, "http://x").searchParams.get("name")!;
      asked.push(n);
      return new Promise<Response>((resolve) => {
        const reply = () => resolve(new Response(JSON.stringify({ claimed: claimed.has(n.toLowerCase()) })));
        if (held) answer.push(reply);
        else reply();
      });
    };
    NameLogin.mount(document, { fetch: fetcher as typeof fetch, storage: localStorage });
    form.addEventListener("submit", (e) => { if (!e.defaultPrevented) submitted++; }); // after NameLogin's own
  });

  afterEach(() => vi.useRealTimers());

  it("asks only for a name; a claimed one opens the password box once the server says so", async () => {
    type("M");
    type("Mo");
    expect($("login-password").hidden).toBe(true);
    await settle();
    expect(asked).toEqual(["mo"]); // case-blind
    expect($("login-password").hidden).toBe(false);
    expect($("login-status").textContent).toBe("This name is claimed. Enter its password.");
    type("Mona");
    expect($("login-password").hidden).toBe(true);
    await settle();
    expect($("login-password").hidden).toBe(true);
    expect($("login-status").textContent).toBe("");
  });

  it("doesn't ask about what can't be a name, or ask twice", async () => {
    type("no spaces");
    await settle();
    type("Mo");
    await settle();
    type("Mon");
    type("Mo");
    await settle();
    expect(asked).toEqual(["mo"]); // case-blind
    expect($("login-password").hidden).toBe(false);
  });

  it("a name you've given a password for before opens the box at once", async () => {
    held = true;
    type("Mo");
    await settle();
    password().value = "password1";
    enter();
    expect(submitted).toBe(1);
    expect(new KnownNames(localStorage).has("mo")).toBe(true);

    document.body.innerHTML = FORM;
    form = document.querySelector("form")!;
    NameLogin.mount(document, { fetch: (() => new Promise(() => {})) as unknown as typeof fetch, storage: localStorage });
    type("MO");
    expect($("login-password").hidden).toBe(false);
  });

  it("a remembered name the server says is free again is forgotten", async () => {
    new KnownNames(localStorage).add("lena");
    type("Lena");
    expect($("login-password").hidden).toBe(false);
    await settle();
    expect($("login-password").hidden).toBe(true);
    expect(new KnownNames(localStorage).has("lena")).toBe(false);
  });

  it("Enter before the server answers waits, then stops a claimed name with an error", async () => {
    held = true;
    type("Mo");
    enter();
    expect(submitted).toBe(0);
    await settle();
    expect(submitted).toBe(0);
    expect($("login-password").hidden).toBe(false);
    expect($("login-error").textContent).toBe("This name has already been claimed. Enter its password to use it.");
    expect(document.activeElement).toBe(password());
    type("Mo2");
    expect($("login-error").textContent).toBe("");
  });

  it("Enter before the server answers goes ahead with a free name", async () => {
    held = true;
    type("Lena");
    enter();
    await settle();
    expect(submitted).toBe(1);
  });

  it("Enter with the box open and empty asks for the password", async () => {
    type("Mo");
    await settle();
    enter();
    expect(submitted).toBe(0);
    expect($("login-error").textContent).toBe("Enter this name's password.");
  });

  it("a free name, or one that can't be, goes straight to the server", async () => {
    type("Lena");
    await settle();
    enter();
    type("x");
    enter();
    expect(submitted).toBe(2);
  });

  it("the server's own word stands: a box it showed stays for that name", () => {
    document.body.innerHTML = FORM.replace(" hidden>", ">").replace('id="username" name="username"', 'id="username" name="username" value="mo"');
    form = document.querySelector("form")!;
    NameLogin.mount(document, { fetch: (() => new Promise(() => {})) as unknown as typeof fetch, storage: localStorage });
    expect($("login-password").hidden).toBe(false);
  });
});
