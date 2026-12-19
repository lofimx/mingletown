// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { RosterPanel } from "./RosterPanel";

const p = (username: string, x = 0) => ({ username, character: "c", x, z: 0, facing: 0 });

describe("RosterPanel", () => {
  let count: HTMLElement;
  let list: HTMLElement;
  let panel: RosterPanel;
  const rows = () => [...list.querySelectorAll("li")];

  beforeEach(() => {
    count = document.createElement("div");
    list = document.createElement("ul");
    panel = new RosterPanel(count, list, "xx");
  });

  it("shows the count and one row per player, in order", () => {
    panel.render([p("Alice"), p("Bob")], "Alice");
    expect(count.textContent).toBe("2 online");
    expect(rows().map((li) => li.dataset.username)).toEqual(["Alice", "Bob"]);
    expect(rows()[0].classList.contains("xx-roster__self")).toBe(true);
    expect(rows()[0].textContent).toBe("Alice (you)");
  });

  it("updates rows in place when players move (no rebuild)", () => {
    panel.render([p("Alice"), p("Bob")], "Alice");
    const [alice, bob] = rows();
    panel.render([p("Alice", 3), p("Bob")], "Alice");
    expect(rows()[0]).toBe(alice);
    expect(rows()[1]).toBe(bob);
    expect(alice.dataset.cell).toBe("3,0");
  });

  it("adds arrivals in order and removes leavers", () => {
    panel.render([p("Alice"), p("Carol")], "Alice");
    const carol = rows()[1];
    panel.render([p("Alice"), p("Bob"), p("Carol")], "Alice");
    expect(rows().map((li) => li.dataset.username)).toEqual(["Alice", "Bob", "Carol"]);
    expect(rows()[2]).toBe(carol);
    panel.render([p("Alice"), p("Carol")], "Alice");
    expect(rows().map((li) => li.dataset.username)).toEqual(["Alice", "Carol"]);
  });

  it("shows Call/Join buttons with accessible names, and an On call badge", () => {
    const clicked: string[] = [];
    panel.onAction = (u) => clicked.push(u);
    panel.render([p("Alice"), p("Bob")], "Alice", (u) => (u === "Bob" ? "call" : null));
    const button = list.querySelector("button")!;
    expect(button.getAttribute("aria-label")).toBe("Call Bob");
    button.click();
    expect(clicked).toEqual(["Bob"]);

    panel.render([p("Alice"), p("Bob")], "Alice", (u) => (u === "Bob" ? "in-call" : null));
    expect(list.querySelector("button")).toBeNull();
    expect(list.querySelector(".xx-roster__badge")?.textContent).toBe("On call");
  });

  it("keeps the same button while the action is unchanged (focus survives updates)", () => {
    panel.render([p("Alice"), p("Bob")], "Alice", (u) => (u === "Bob" ? "call" : null));
    const button = list.querySelector("button");
    panel.render([p("Alice"), p("Bob", 2)], "Alice", (u) => (u === "Bob" ? "call" : null));
    expect(list.querySelector("button")).toBe(button);
  });

  it("in a combat space, says who's up for a fight", () => {
    const fighter = { username: "Bo", character: "x", x: 0, z: 0, facing: 0, fighting: true };
    panel.render([fighter], "Amy");
    expect(list.querySelector(".mt-roster__fighter")).toBeNull();
    panel.showFighters = true;
    panel.render([fighter], "Amy");
    const tag = list.querySelector("li[data-username=Bo] .mt-roster__fighter")!;
    expect(tag.querySelector("svg[data-icon=sword][aria-hidden=true]")).not.toBeNull();
    expect(list.querySelector("li[data-username=Bo]")!.textContent).toBe("Bo, up for a fight"); // the words are visually hidden
    panel.render([{ ...fighter, fighting: false }], "Amy");
    expect(list.querySelector(".mt-roster__fighter")).toBeNull();
  });
});
