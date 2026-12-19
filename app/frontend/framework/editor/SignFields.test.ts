// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { signFields } from "./SignFields";

describe("signFields", () => {
  it("a labelled text box saved on change, and a switch for visitors' notes", () => {
    const onChange = vi.fn();
    const box = signFields("kt", "Signpost", { text: "Hi", dynamic: false }, "sign-0", onChange);
    document.body.append(box);
    const text = box.querySelector("textarea")!;
    expect(box.querySelector(`label[for="${text.id}"]`)?.textContent).toBe("What the signpost says");
    expect(text.maxLength).toBe(500);

    text.value = "Hello";
    text.dispatchEvent(new Event("change"));
    expect(onChange).toHaveBeenLastCalledWith({ text: "Hello", dynamic: false });

    const toggle = box.querySelector<HTMLButtonElement>("[role=switch]")!;
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    toggle.click();
    expect(onChange).toHaveBeenLastCalledWith({ text: "Hello", dynamic: true });
  });
});
