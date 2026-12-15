// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { syncKeyed } from "./KeyedList";

const make = (item: { id: string; text: string }) => {
  const li = document.createElement("li");
  li.textContent = item.text;
  return li;
};
const set = (el: HTMLElement, item: { text: string }) => {
  if (el.textContent !== item.text) el.textContent = item.text;
};

describe("syncKeyed", () => {
  it("creates, updates in place, reorders and removes by key", () => {
    const ul = document.createElement("ul");
    syncKeyed(ul, [{ id: "a", text: "A" }, { id: "b", text: "B" }], (i) => i.id, make, set);
    const [a, b] = [...ul.children];

    syncKeyed(ul, [{ id: "c", text: "C" }, { id: "b", text: "B2" }, { id: "a", text: "A" }], (i) => i.id, make, set);
    expect([...ul.children].map((e) => e.textContent)).toEqual(["C", "B2", "A"]);
    expect(ul.children[1]).toBe(b);
    expect(ul.children[2]).toBe(a);

    syncKeyed(ul, [{ id: "a", text: "A" }], (i) => i.id, make, set);
    expect([...ul.children]).toEqual([a]);
  });

  it("keeps keyboard focus inside an element across updates", () => {
    const ul = document.createElement("ul");
    document.body.append(ul);
    const withButton = (item: { id: string; text: string }) => {
      const li = document.createElement("li");
      li.append(document.createElement("button"));
      return li;
    };
    syncKeyed(ul, [{ id: "a", text: "A" }], (i) => i.id, withButton);
    const button = ul.querySelector("button")!;
    button.focus();
    syncKeyed(ul, [{ id: "z", text: "Z" }, { id: "a", text: "A2" }], (i) => i.id, withButton);
    expect(document.activeElement).toBe(button);
    ul.remove();
  });
});
