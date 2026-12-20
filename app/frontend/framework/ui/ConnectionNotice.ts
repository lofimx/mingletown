import type { Announcer } from "./Announcer";

const WORDS = "Not connected. Trying again…";

/**
 * Says when the world has lost its connection to the server (the cable
 * reconnects by itself): a line at the top of the screen, shown once it's
 * been gone a moment (a blip shows nothing), and spoken; "Connected again."
 * when it's back. While it's gone, actions do nothing, so the world calls
 * refuse() instead of sending them.
 */
export class ConnectionNotice {
  static readonly GRACE_MS = 1500;
  readonly element: HTMLElement;
  private open = true;
  private timer = 0;

  constructor(host: HTMLElement, private readonly announcer: Announcer) {
    this.element = document.createElement("div");
    this.element.className = "mt-connection";
    this.element.dataset.testid = "connection";
    this.element.textContent = WORDS;
    this.element.hidden = true;
    host.append(this.element);
  }

  get online(): boolean {
    return this.open;
  }

  /** The cable's socket opened (true) or closed (false). */
  set(open: boolean): void {
    this.open = open;
    if (open) {
      window.clearTimeout(this.timer);
      this.timer = 0;
      if (!this.element.hidden) {
        this.element.hidden = true;
        this.announcer.say("Connected again.");
      }
      return;
    }
    if (this.element.hidden && !this.timer) this.timer = window.setTimeout(() => this.show(), ConnectionNotice.GRACE_MS);
  }

  /** Something was tried while not connected: show it now, and say so. */
  refuse(): void {
    window.clearTimeout(this.timer);
    this.timer = 0;
    this.element.hidden = false;
    this.announcer.say(WORDS);
  }

  private show(): void {
    this.timer = 0;
    if (this.open || !this.element.hidden) return;
    this.element.hidden = false;
    this.announcer.say(WORDS);
  }
}
