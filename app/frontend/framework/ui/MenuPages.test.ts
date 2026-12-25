// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { MenuPages } from "./MenuPages";

describe("MenuPages", () => {
  let pages: MenuPages;
  const page = (name: string) => document.querySelector<HTMLElement>(`[data-menu-page=${name}]`)!;
  const focusedText = () => document.activeElement?.textContent?.trim();

  beforeEach(() => {
    document.body.innerHTML = `<nav>
      <div data-menu-page="main">
        <button class="item" data-submenu="places">Go to</button>
        <button class="item">Change character</button>
      </div>
      <div data-menu-page="places" hidden>
        <button data-submenu-back>Back</button>
        <ul><li><button class="item">Go to Plaza</button></li></ul>
      </div>
    </nav>`;
    pages = new MenuPages(document.querySelector("nav")!, ".item");
  });

  it("drills into a page and focuses its first item", () => {
    (document.querySelector("[data-submenu=places]") as HTMLButtonElement).click();
    expect(page("main").hidden).toBe(true);
    expect(page("places").hidden).toBe(false);
    expect(focusedText()).toBe("Go to Plaza");
    expect(pages.current).toBe("places");
  });

  it("a page with nothing to choose (a list to read) focuses its Back button", () => {
    page("places").querySelector("ul")!.innerHTML = "<li>A clay bowl</li>";
    (document.querySelector("[data-submenu=places]") as HTMLButtonElement).click();
    expect(focusedText()).toBe("Back");
  });

  it("Back returns to the main page with focus on the item that opened it", () => {
    (document.querySelector("[data-submenu=places]") as HTMLButtonElement).click();
    (document.querySelector("[data-submenu-back]") as HTMLButtonElement).click();
    expect(page("main").hidden).toBe(false);
    expect(page("places").hidden).toBe(true);
    expect(focusedText()).toBe("Go to");
  });

  it("reset shows the main page without moving focus; focusFirst focuses its first item", () => {
    (document.querySelector("[data-submenu=places]") as HTMLButtonElement).click();
    pages.reset();
    expect(pages.current).toBe("main");
    expect(page("places").hidden).toBe(true);
    pages.focusFirst();
    expect(focusedText()).toBe("Go to");
  });

  it("focusFirst skips hidden items", () => {
    (document.querySelector("[data-submenu=places]") as HTMLElement).hidden = true;
    pages.focusFirst();
    expect(focusedText()).toBe("Change character");
  });
});
