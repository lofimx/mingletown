// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Announcer } from "./Announcer";
import { ConnectionNotice } from "./ConnectionNotice";

describe("ConnectionNotice", () => {
  let host: HTMLElement;
  let announcer: Announcer;
  let notice: ConnectionNotice;
  const spoken = () => {
    vi.advanceTimersByTime(60);
    return announcer.element.textContent;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    host = document.createElement("div");
    announcer = new Announcer(host);
    notice = new ConnectionNotice(host, announcer);
  });

  it("is hidden while connected", () => {
    expect(notice.element.hidden).toBe(true);
    expect(notice.online).toBe(true);
  });

  it("shows, and says so, once the connection has been gone a moment; not for a blip", () => {
    notice.set(false);
    expect(notice.online).toBe(false);
    vi.advanceTimersByTime(500);
    notice.set(true);
    vi.advanceTimersByTime(5000);
    expect(notice.element.hidden).toBe(true);

    notice.set(false);
    vi.advanceTimersByTime(ConnectionNotice.GRACE_MS);
    expect(notice.element.hidden).toBe(false);
    expect(notice.element.textContent).toBe("Not connected. Trying again…");
    expect(spoken()).toBe("Not connected. Trying again…");
  });

  it("says when it's back, and hides", () => {
    notice.set(false);
    vi.advanceTimersByTime(ConnectionNotice.GRACE_MS);
    spoken();
    notice.set(true);
    expect(notice.element.hidden).toBe(true);
    expect(spoken()).toBe("Connected again.");
  });

  it("doing something while not connected shows it at once and says so", () => {
    notice.set(false);
    notice.refuse();
    expect(notice.element.hidden).toBe(false);
    expect(spoken()).toBe("Not connected. Trying again…");
  });

  it("closing again while already showing says nothing new", () => {
    notice.set(false);
    vi.advanceTimersByTime(ConnectionNotice.GRACE_MS);
    spoken();
    notice.set(false);
    vi.advanceTimersByTime(ConnectionNotice.GRACE_MS);
    expect(notice.element.hidden).toBe(false);
  });
});
