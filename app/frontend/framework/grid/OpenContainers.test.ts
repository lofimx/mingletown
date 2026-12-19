import { describe, expect, it } from "vitest";
import { OpenContainers } from "./OpenContainers";

describe("OpenContainers", () => {
  it("knows which containers are open until each one closes", () => {
    const open = OpenContainers.none.opened(3, 2, 1000).opened(5, 2, 2000);
    expect(open.isOpen(3, 2, 999)).toBe(true);
    expect(open.isOpen(3, 2, 1000)).toBe(false);
    expect(open.isOpen(5, 2, 1500)).toBe(true);
    expect(open.isOpen(4, 2, 0)).toBe(false);
  });

  it("forgets closed ones, and is unchanged when nothing has closed", () => {
    const open = OpenContainers.none.opened(3, 2, 1000);
    expect(open.closedBy(500)).toBe(open);
    expect(open.closedBy(1000).isOpen(3, 2, 0)).toBe(false);
  });

  it("a later opening of the same container replaces the earlier one", () => {
    expect(OpenContainers.none.opened(3, 2, 1000).opened(3, 2, 5000).isOpen(3, 2, 4000)).toBe(true);
  });
});
