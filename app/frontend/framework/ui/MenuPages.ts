/**
 * Drill-in submenus for a popover menu. The menu holds pages
 * (`[data-menu-page=main]` plus one per submenu, hidden). A
 * `[data-submenu=<page>]` button shows that page and focuses its first item.
 * `[data-submenu-back]` returns to the main page, with focus on the button
 * that opened the subpage. Each subpage should have a heading, with its list
 * labelled by that heading.
 *
 * Escape still closes the whole popover (that's native). Call `reset()` when
 * it closes, so it reopens on the main page.
 */
export class MenuPages {
  private opener: HTMLElement | null = null;
  current = "main";

  constructor(private readonly root: HTMLElement, private readonly itemSelector: string) {
    root.addEventListener("click", (e) => {
      const target = e.target as Element;
      const open = target.closest<HTMLElement>("[data-submenu]");
      if (open) {
        this.opener = open;
        this.show(open.dataset.submenu!);
        this.focusFirst();
        return;
      }
      if (target.closest("[data-submenu-back]")) {
        this.show("main");
        (this.opener ?? this.firstItem())?.focus();
      }
    });
  }

  reset(): void {
    this.show("main");
    this.opener = null;
  }

  /** Focuses the first visible item on the current page (its Back button, if it has no items: a list to read). */
  focusFirst(): void {
    const page = this.root.querySelector<HTMLElement>(`[data-menu-page="${this.current}"]`);
    (this.firstItem() ?? page?.querySelector<HTMLElement>("[data-submenu-back]"))?.focus();
  }

  private firstItem(): HTMLElement | undefined {
    const page = this.root.querySelector<HTMLElement>(`[data-menu-page="${this.current}"]`);
    return [...(page?.querySelectorAll<HTMLElement>(this.itemSelector) ?? [])].find((el) => !el.closest("[hidden]"));
  }

  private show(name: string): void {
    this.current = name;
    for (const page of this.root.querySelectorAll<HTMLElement>("[data-menu-page]")) page.hidden = page.dataset.menuPage !== name;
  }
}
