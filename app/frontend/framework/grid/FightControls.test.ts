// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Announcer } from "../ui/Announcer";
import { FightControls } from "./FightControls";

describe("FightControls", () => {
  let host: HTMLElement;
  let announcer: Announcer;
  let sent: [string, Record<string, unknown>][];
  const make = (combatSpace = true, fighting = true) =>
    new FightControls(host, announcer, (action, data) => sent.push([action, data]), "Rae", combatSpace, fighting);
  const spoken = () => {
    vi.advanceTimersByTime(60);
    return announcer.element.textContent;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    host = document.createElement("div");
    announcer = new Announcer(host);
    sent = [];
  });

  it("the button has the HUD's tooltip (not the browser's), and is named for screen readers", () => {
    const fights = make();
    expect([fights.button.getAttribute("aria-label"), fights.button.dataset.tooltip, fights.button.title]).toEqual(["Attack", "Attack", ""]);
  });

  it("attacks from the button, the key or a right-click, when you can fight here", () => {
    const fights = make();
    expect(fights.button.hidden).toBe(false);
    fights.button.click();
    vi.advanceTimersByTime(1000);
    fights.attack(performance.now());
    vi.advanceTimersByTime(1000);
    const canvas = document.createElement("canvas");
    fights.listenForRightClick(canvas);
    const right = new MouseEvent("contextmenu", { cancelable: true });
    canvas.dispatchEvent(right);
    expect(right.defaultPrevented).toBe(true);
    expect(sent).toEqual([["attack", {}], ["attack", {}], ["attack", {}]]);
  });

  it("you swing at once, with or without anyone in reach, once a second", () => {
    const fights = make();
    const swing = vi.fn();
    fights.onSwing = swing;
    fights.attack(5000);
    expect(swing).toHaveBeenCalledWith("Rae");
    fights.attack(5500);
    expect(swing).toHaveBeenCalledTimes(1);
    expect(sent).toHaveLength(1);
    fights.receive({ type: "attacked", by: "Rae", target: null, hit: false });
    expect(swing).toHaveBeenCalledTimes(1); // not again when the server echoes it
    fights.attack(6000);
    expect(swing).toHaveBeenCalledTimes(2);
  });

  it("with a bow, you shoot instead of swinging: when the server says at whom, where you can fight", () => {
    const fights = make();
    const swing = vi.fn();
    const shoot = vi.fn();
    fights.onSwing = swing;
    fights.onShoot = shoot;
    fights.holding = () => "bow";
    fights.attack(5000);
    expect(swing).not.toHaveBeenCalled();
    expect(shoot).not.toHaveBeenCalled();
    expect(sent).toEqual([["attack", {}]]);
    fights.receive({ type: "attacked", by: "Rae", target: "Sam", hit: false, weapon: "bow" });
    expect(shoot).toHaveBeenCalledWith("Rae", "Sam", false);
    expect(swing).not.toHaveBeenCalled();
  });

  it("anyone's bow shot flies an arrow; anyone else's sword swings", () => {
    const fights = make();
    const swing = vi.fn();
    const shoot = vi.fn();
    fights.onSwing = swing;
    fights.onShoot = shoot;
    fights.receive({ type: "attacked", by: "Sam", target: "Rae", hit: true, hearts: 4, weapon: "bow" });
    expect(shoot).toHaveBeenCalledWith("Sam", "Rae", true);
    fights.receive({ type: "attacked", by: "Sam", target: null, hit: false, weapon: "bow" });
    expect(shoot).toHaveBeenCalledWith("Sam", null, false);
    fights.receive({ type: "attacked", by: "Sam", target: null, hit: false, weapon: "sword" });
    expect(swing).toHaveBeenCalledWith("Sam");
    expect(shoot).toHaveBeenCalledTimes(2);
  });

  it("with a bow where you can't fight, the arrow flies for show at once", () => {
    const peaceful = make(false, true);
    const shoot = vi.fn();
    const swing = vi.fn();
    peaceful.onShoot = shoot;
    peaceful.onSwing = swing;
    peaceful.holding = () => "bow";
    peaceful.attack();
    expect(shoot).toHaveBeenCalledWith("Rae", null, false);
    expect(swing).not.toHaveBeenCalled();
    expect(spoken()).toBe("There's no fighting in this space.");
  });

  it("swings for show and says why not, and keeps the browser's menu, where you can't", () => {
    const peaceful = make(false, true);
    const swing = vi.fn();
    peaceful.onSwing = swing;
    expect(peaceful.button.hidden).toBe(true);
    peaceful.attack();
    expect(swing).toHaveBeenCalledWith("Rae");
    expect(spoken()).toBe("There's no fighting in this space.");
    const unwilling = make(true, false);
    unwilling.onSwing = swing;
    unwilling.attack();
    expect(swing).toHaveBeenCalledTimes(2);
    expect(spoken()).toBe("To fight, switch on “Up for a fight” in Settings.");
    const canvas = document.createElement("canvas");
    peaceful.listenForRightClick(canvas);
    const right = new MouseEvent("contextmenu", { cancelable: true });
    canvas.dispatchEvent(right);
    expect(right.defaultPrevented).toBe(false);
    expect(sent).toEqual([]);
  });

  it("passes on swings, hits and knock-outs, and says them", () => {
    const fights = make();
    const swing = vi.fn();
    const struck = vi.fn();
    const out = vi.fn();
    Object.assign(fights, { onSwing: swing, onStruck: struck, onKnockedOut: out });
    fights.receive({ type: "attacked", by: "Bo", target: "Rae", hit: true, hearts: 4, refill_at: 9000 });
    expect(swing).toHaveBeenCalledWith("Bo");
    expect(struck).toHaveBeenCalledWith("Rae", 4, 9000);
    expect(spoken()).toBe("Bo hit you. You have 4 of 5 hearts.");
    fights.receive({ type: "knocked_out", username: "Rae", by: "Bo", x: 1, z: 2 });
    expect(out).toHaveBeenCalledWith("Rae", 1, 2);
    expect(struck).toHaveBeenLastCalledWith("Rae", 5, undefined);
    expect(fights.receive({ type: "opened" })).toBe(false);
  });

  it("shows your hearts while hurt", () => {
    const fights = make();
    const hearts = host.querySelector<HTMLElement>("[data-testid=hearts]")!;
    const me = { username: "Rae", character: "x", x: 0, z: 0, facing: 0, fighting: true };
    fights.update({ ...me, hearts: 5 }, 0);
    expect(hearts.hidden).toBe(true);
    fights.update({ ...me, hearts: 3, refill_at: 1000 }, 0);
    expect([hearts.hidden, hearts.getAttribute("aria-label"), hearts.textContent]).toEqual([false, "You have 3 of 5 hearts", "♥♥♥♡♡"]);
    fights.update({ ...me, hearts: 3, refill_at: 1000 }, 1000);
    expect(hearts.hidden).toBe(true);
  });
});
