/**
 * Tabs, as the ARIA pattern has them: a row of buttons of which one is
 * chosen and the only one Tab reaches; the arrow keys, Home and End move
 * between them, and show each one's panel. Built round buttons already in
 * the page: role=tab with aria-controls.
 */
export class Tabs {
  private readonly tabs: HTMLButtonElement[];
  onShow: (panel: string) => void = () => {};

  constructor(private readonly list: HTMLElement) {
    this.tabs = [...list.querySelectorAll<HTMLButtonElement>("[role=tab]")];
    list.addEventListener("click", (e) => {
      const tab = (e.target as Element).closest<HTMLButtonElement>("[role=tab]");
      if (tab) this.choose(tab);
    });
    list.addEventListener("keydown", (e) => {
      const at = this.tabs.indexOf(document.activeElement as HTMLButtonElement);
      const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: this.tabs.length - 1 }[e.key];
      if (at < 0 || to === undefined) return;
      e.preventDefault();
      const tab = this.tabs[(to + this.tabs.length) % this.tabs.length];
      this.choose(tab);
      tab.focus();
    });
  }

  /** Shows the panel with this id, and focuses its tab. */
  show(panel: string): void {
    const tab = this.tabs.find((t) => t.getAttribute("aria-controls") === panel);
    if (!tab) return;
    this.choose(tab);
    tab.focus();
  }

  private choose(chosen: HTMLButtonElement): void {
    for (const tab of this.tabs) {
      const on = tab === chosen;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(tab.getAttribute("aria-controls") ?? "");
      if (panel) panel.hidden = !on;
    }
    this.onShow(chosen.getAttribute("aria-controls") ?? "");
  }
}
