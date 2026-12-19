import { describe, expect, it } from "vitest";
import { actionFor, keyLabel } from "./ActionKeys";

describe("actionFor", () => {
  it("with W A S D on: F uses, Space attacks", () => {
    expect(actionFor("KeyF", true)).toBe("use");
    expect(actionFor("Space", true)).toBe("attack");
    expect(actionFor("KeyX", true)).toBeNull();
  });

  it("with the arrow layout: Space uses, X attacks", () => {
    expect(actionFor("Space", false)).toBe("use");
    expect(actionFor("KeyX", false)).toBe("attack");
    expect(actionFor("KeyF", false)).toBeNull();
  });

  it("Enter never acts (it could press the wrong widget)", () => {
    expect(actionFor("Enter", true)).toBeNull();
    expect(actionFor("Enter", false)).toBeNull();
  });
});

describe("keyLabel", () => {
  it("names the key for each action in each layout", () => {
    expect([keyLabel("use", true), keyLabel("attack", true)]).toEqual(["F", "Space"]);
    expect([keyLabel("use", false), keyLabel("attack", false)]).toEqual(["Space", "X"]);
  });
});
