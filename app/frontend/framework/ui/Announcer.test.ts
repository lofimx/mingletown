// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Announcer } from "./Announcer";

describe("Announcer", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("is a polite, atomic status region", () => {
    const a = new Announcer(document.body);
    expect(a.element.getAttribute("role")).toBe("status");
    expect(a.element.getAttribute("aria-live")).toBe("polite");
    expect(a.element.getAttribute("aria-atomic")).toBe("true");
  });

  it("sets the text after clearing it, so repeats are re-announced", () => {
    const a = new Announcer(document.body);
    a.say("Bob joined Plaza");
    vi.runAllTimers();
    expect(a.element.textContent).toBe("Bob joined Plaza");
    a.say("Bob joined Plaza");
    expect(a.element.textContent).toBe("");
    vi.runAllTimers();
    expect(a.element.textContent).toBe("Bob joined Plaza");
  });

  it("speaks messages said together as one announcement", () => {
    const a = new Announcer(document.body);
    a.say("Bob joined Plaza.");
    a.say("Carol joined Plaza.");
    vi.runAllTimers();
    expect(a.element.textContent).toBe("Bob joined Plaza. Carol joined Plaza.");
    a.say("Bob left Plaza.");
    vi.runAllTimers();
    expect(a.element.textContent).toBe("Bob left Plaza.");
  });
});
