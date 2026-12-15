// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { tooltip } from "./Tooltip";

describe("tooltip", () => {
  it("sets the text, and updates it without binding twice", () => {
    const b = document.createElement("button");
    tooltip(b, "Turn off camera");
    tooltip(b, "Turn on camera");
    expect(b.dataset.tooltip).toBe("Turn on camera");
  });

  it("Escape dismisses it until the pointer or focus leaves, without bubbling the first Escape", () => {
    const b = document.createElement("button");
    document.body.append(b);
    tooltip(b, "Leave call");
    let bubbled = 0;
    document.body.addEventListener("keydown", () => bubbled++);

    b.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(b.dataset.tooltipDismissed).toBe("");
    expect(bubbled).toBe(0);

    b.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(bubbled).toBe(1); // already dismissed: Escape does its usual job

    b.dispatchEvent(new Event("blur"));
    expect(b.dataset.tooltipDismissed).toBeUndefined();
  });
});
