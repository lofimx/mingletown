// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { iconButton, iconToggle, setPressed } from "./MediaPrompt";

describe("iconToggle + setPressed", () => {
  it("holds both icons and reports state through aria-pressed, its name and a tooltip", () => {
    const onClick = vi.fn();
    const button = iconToggle("Microphone", "mic", "mic-off", onClick);
    setPressed(button, true);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.getAttribute("aria-label")).toBe("Microphone: on");
    expect(button.dataset.tooltip).toBe("Turn off microphone");
    expect([...button.querySelectorAll("svg")].map((s) => s.dataset.icon)).toEqual(["mic", "mic-off"]);
    expect(button.textContent).toBe("");

    setPressed(button, false);
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.getAttribute("aria-label")).toBe("Microphone: off");
    expect(button.dataset.tooltip).toBe("Turn on microphone");
    expect(button.querySelectorAll("svg")).toHaveLength(2); // nothing rebuilt

    button.click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("keeps icons decorative", () => {
    const button = iconToggle("Camera", "camera", "camera-off", () => {});
    for (const svg of button.querySelectorAll("svg")) expect(svg.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("iconButton", () => {
  it("has a fixed name and a matching tooltip", () => {
    const button = iconButton("Leave call", "hang-up", () => {}, "mt-toggle--danger");
    expect(button.getAttribute("aria-label")).toBe("Leave call");
    expect(button.dataset.tooltip).toBe("Leave call");
    expect(button.classList.contains("mt-toggle--danger")).toBe(true);
  });
});
