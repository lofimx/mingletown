// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Announcer } from "../ui/Announcer";
import { ActionButton } from "./ActionButton";
import type { MapUsable } from "./Usables";

const chest: MapUsable = { x: 3, z: 2, kind: "chest", name: "Chest", opened: "dungeon:91", text: "", dynamic: false, weapon: null };
const sign: MapUsable = { x: 5, z: 2, kind: "sign", name: "Signpost", opened: null, text: "Hi", dynamic: false, weapon: null };
const EAST = Math.PI / 2;

describe("ActionButton", () => {
  let host: HTMLElement;
  let announcer: Announcer;
  let sent: [string, Record<string, unknown>][];
  let button: ActionButton;

  beforeEach(() => {
    vi.useFakeTimers();
    host = document.createElement("div");
    announcer = new Announcer(host);
    sent = [];
    button = new ActionButton(host, announcer, (action, data) => sent.push([action, data]), () => true);
    button.setUsables([chest, sign]);
  });
  afterEach(() => vi.useRealTimers());

  const spoken = () => {
    vi.advanceTimersByTime(60);
    return announcer.element.textContent;
  };

  it("talking to someone who isn't a person is the world's, not the server's", () => {
    const security: MapUsable = { x: 2, z: 3, kind: "npc", name: "Security", opened: null, text: "Hello!", dynamic: false, weapon: null };
    const talked: MapUsable[] = [];
    button.onTalk = (u) => talked.push(u);
    button.setUsables([security]);
    button.update({ x: 2, z: 2 }, 0, 0);
    expect(button.element.textContent).toBe("F Talk to Security");
    button.use();
    expect(talked).toEqual([security]);
    expect(sent).toEqual([]);
  });

  it("prompts for what you face, and uses it", () => {
    button.update({ x: 2, z: 2 }, EAST, 0);
    expect(button.element.hidden).toBe(false);
    expect(button.element.textContent).toBe("F Open the chest");
    expect(spoken()).toBe("F: open the chest.");
    button.use();
    expect(sent).toEqual([["use", { x: 3, z: 2 }]]);
  });

  it("a new list with the same thing in it doesn't repeat the prompt over other news", () => {
    button.update({ x: 2, z: 2 }, EAST, 0);
    expect(spoken()).toBe("F: open the chest.");
    announcer.say("News.");
    button.setUsables([chest]);
    button.update({ x: 2, z: 2 }, EAST, 0);
    expect(spoken()).toBe("News.");
    button.setUsables([]);
    button.update({ x: 2, z: 2 }, EAST, 0);
    expect(button.element.hidden).toBe(true);
  });

  it("hides the prompt with nothing in reach, and says so if you press anyway", () => {
    button.update({ x: 0, z: 0 }, EAST, 0);
    expect(button.element.hidden).toBe(true);
    button.use();
    expect(sent).toEqual([]);
    expect(spoken()).toBe("There's nothing here to use.");
  });

  it("an open container isn't offered until it closes; the world hears it opened", () => {
    const opened = vi.fn();
    button.onOpened = opened;
    button.receive({ type: "opened", x: 3, z: 2, closes_at: 1000 });
    expect(opened).toHaveBeenCalledWith(chest);
    expect(button.isOpen(3, 2, 999)).toBe(true);
    button.update({ x: 2, z: 2 }, EAST, 500);
    expect(button.element.hidden).toBe(true);
    button.update({ x: 2, z: 2 }, EAST, 1000);
    expect(button.element.textContent).toBe("F Open the chest");
  });

  it("joining a map learns which containers are already open", () => {
    button.receive({ type: "containers", open: [{ x: 3, z: 2, closes_at: 1000 }] });
    expect(button.isOpen(3, 2, 0)).toBe(true);
  });

  it("shows and says what you found, then goes back to the prompt", () => {
    const found = vi.fn();
    button.onFound = found;
    button.update({ x: 2, z: 2 }, EAST, 0);
    spoken();
    button.receive({ type: "found", x: 3, z: 2, kind: "chest", opened: true, coins: 20, weapon: { kind: "long_sword", name: "Long sword" }, kept: true, had: false });
    expect(found).toHaveBeenCalledWith(chest, { coins: 20, weapon: "long_sword", kept: true });
    expect(button.element.textContent).toBe("You found 20 coins and a long sword in the chest!");
    expect(spoken()).toBe("You found 20 coins and a long sword in the chest!");
    vi.advanceTimersByTime(4000);
    expect(button.element.textContent).toBe("F Open the chest");
  });

  it("signs are read from the server too", () => {
    button.update({ x: 5, z: 3 }, Math.PI, 0); // facing up at the sign
    expect(button.element.textContent).toBe("F Read the signpost");
    button.use();
    expect(sent).toEqual([["use", { x: 5, z: 2 }]]);
  });

  it("clicking the prompt uses the thing, and the arrow layout names Space", () => {
    const arrows = new ActionButton(host, announcer, (action, data) => sent.push([action, data]), () => false);
    arrows.setUsables([chest]);
    arrows.update({ x: 2, z: 2 }, EAST, 0);
    expect(arrows.element.textContent).toBe("Space Open the chest");
    arrows.element.click();
    expect(sent).toEqual([["use", { x: 3, z: 2 }]]);
  });

  it("says when the server found it out of reach", () => {
    expect(button.receive({ type: "out_of_reach", x: 3, z: 2 })).toBe(true);
    expect(button.element.textContent).toBe("The chest is too far away.");
    expect(spoken()).toBe("The chest is too far away.");
  });

  it("ignores other messages", () => {
    expect(button.receive({ type: "player_moved" })).toBe(false);
  });
});
