// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { parseSign, sameSign, signFields } from "./SignFields";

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

  it("a link's text and address, saved on change; both blank is no link", () => {
    const onChange = vi.fn();
    const box = signFields("km", "Banner", { text: "Hi", dynamic: false }, "sign-0", onChange);
    document.body.append(box);
    const label = box.querySelector<HTMLInputElement>("input[data-focus-key='sign-0-link-label']")!;
    const path = box.querySelector<HTMLInputElement>("input[data-focus-key='sign-0-link-path']")!;
    expect(box.querySelector(`label[for="${label.id}"]`)?.textContent).toBe("Link text");
    expect(box.querySelector(`label[for="${path.id}"]`)?.textContent).toBe("Link address (a page on this site, such as /worlds)");
    label.value = "Choose a world";
    path.value = "/worlds";
    path.dispatchEvent(new Event("change"));
    expect(onChange).toHaveBeenLastCalledWith({ text: "Hi", dynamic: false, link: { label: "Choose a world", path: "/worlds" } });
    label.value = "";
    path.value = " ";
    label.dispatchEvent(new Event("change"));
    expect(onChange).toHaveBeenLastCalledWith({ text: "Hi", dynamic: false });
  });

  it("someone to talk to (an NPC) has only their words", () => {
    const onChange = vi.fn();
    const box = signFields("km", "Security", { text: "Hello!", dynamic: false }, "sign-1", onChange, { words: true });
    document.body.append(box);
    const text = box.querySelector("textarea")!;
    expect(box.querySelector(`label[for="${text.id}"]`)?.textContent).toBe("What Security says");
    expect(box.querySelector("[role=switch]")).toBeNull();
    expect(box.querySelector("input")).toBeNull();
  });
});

describe("parseSign and sameSign", () => {
  it("reads what's saved, keeping a link, and compares the lot", () => {
    const linked = parseSign({ text: "Hi", dynamic: true, link: { label: "Go", path: "/worlds" }, extra: 1 });
    expect(linked).toEqual({ text: "Hi", dynamic: true, link: { label: "Go", path: "/worlds" } });
    expect(parseSign({ text: 3 })).toEqual({ text: "3", dynamic: false });
    expect(parseSign({ text: "Hi", link: "nope" })).toEqual({ text: "Hi", dynamic: false });
    expect(sameSign(linked, { text: "Hi", dynamic: true, link: { label: "Go", path: "/worlds" } })).toBe(true);
    expect(sameSign(linked, { text: "Hi", dynamic: true })).toBe(false);
    expect(sameSign(undefined, { text: "", dynamic: false })).toBe(false);
  });
});
