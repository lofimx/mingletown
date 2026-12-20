import type { Announcer } from "../ui/Announcer";
import { shoots } from "./Arrows";
import { icon } from "../ui/icons";
import { attackWords, heartsLabel, heartsShown, knockoutWords, MAX_HEARTS, type Attacked } from "./Fights";
import type { PlayerState } from "./types";
import { tooltip } from "../ui/Tooltip";

/** One attack a second (Framework::Health::ATTACK_EVERY). */
const ATTACK_MS = 1000;

/**
 * Fights, shared by the worlds: the attack key, right-click and an on-screen
 * Attack button (touch), your own hearts in the HUD while hurt, and
 * announcing the map channel's `attacked` and `knocked_out` messages. The
 * world draws swings, arrows and hearts over heads, and moves you when you're
 * knocked out. Only does anything in spaces that allow combat, for people
 * up for a fight; elsewhere the attack key swings for show and says why
 * it can't hit.
 */
export class FightControls {
  readonly button: HTMLButtonElement;
  private readonly hearts: HTMLElement;
  private shownHearts: number | null = null;
  private lastSwing = -Infinity;
  /** Someone swung (you included): the world animates it. */
  onSwing: (username: string) => void = () => {};
  /** Someone shot an arrow (you included) at target (null: nobody in reach): the world flies it. */
  onShoot: (username: string, target: string | null, hit: boolean) => void = () => {};
  /** The weapon you hold (the world asks its inventory), or null. */
  holding: () => string | null = () => null;
  /** Someone was hit or missed: the world updates them (hearts, refill time). */
  onStruck: (username: string, hearts: number, refillAt: number | undefined) => void = () => {};
  /** Someone was knocked out to x, z (you, perhaps): the world moves them. */
  onKnockedOut: (username: string, x: number, z: number) => void = () => {};

  constructor(
    host: HTMLElement,
    private readonly announcer: Announcer,
    private readonly perform: (action: string, data: Record<string, unknown>) => void,
    private readonly self: string,
    /** The space allows combat. */
    private readonly combatSpace: boolean,
    /** You're up for a fight. */
    private readonly fighting: boolean,
  ) {
    this.button = document.createElement("button");
    this.button.type = "button";
    this.button.className = "mt-attack-button";
    this.button.setAttribute("aria-label", "Attack");
    tooltip(this.button, "Attack");
    this.button.append(icon("sword"));
    this.button.hidden = !this.enabled;
    this.button.dataset.testid = "attack";
    this.button.addEventListener("pointerdown", (e) => e.preventDefault()); // keep focus in the world
    this.button.addEventListener("click", () => this.attack());

    this.hearts = document.createElement("div");
    this.hearts.className = "mt-hearts";
    this.hearts.setAttribute("role", "img");
    this.hearts.dataset.testid = "hearts";
    this.hearts.hidden = true;
    host.append(this.button, this.hearts);
  }

  get enabled(): boolean {
    return this.combatSpace && this.fighting;
  }

  /**
   * The attack key, right-click or the button. You swing straight away,
   * anywhere, whether or not anyone is in reach. Only in a combat space, up
   * for a fight, does the swing reach the server (which says if it landed);
   * elsewhere it's yours alone, and the announcer says why it can't hit.
   * A bow shoots instead: where you can fight, the arrow flies once the
   * server says at whom; elsewhere it flies for show straight away.
   */
  attack(now = performance.now()): void {
    if (now - this.lastSwing < ATTACK_MS) return;
    this.lastSwing = now;
    if (!shoots(this.holding())) this.onSwing(this.self);
    else if (!this.enabled) this.onShoot(this.self, null, false);
    if (!this.combatSpace) return this.announcer.say("There's no fighting in this space.");
    if (!this.fighting) return this.announcer.say("To fight, switch on “Up for a fight” in Settings.");
    this.perform("attack", {});
  }

  /** Right-clicks on the world attack, when you can; otherwise the browser's menu stays. */
  listenForRightClick(canvas: HTMLElement): void {
    canvas.addEventListener("contextmenu", (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this.attack();
    });
  }

  /** Handles the map channel's fight messages; false for anything else. */
  receive(msg: Record<string, unknown>): boolean {
    switch (msg.type) {
      case "attacked": {
        const a = msg as unknown as Attacked & { refill_at?: number };
        if (shoots(a.weapon)) this.onShoot(a.by, a.target, a.hit);
        else if (a.by.toLowerCase() !== this.self.toLowerCase()) this.onSwing(a.by); // yours started when you pressed
        if (a.target && a.hearts !== undefined && a.hearts > 0) this.onStruck(a.target, a.hearts, a.refill_at ?? undefined);
        const words = attackWords(a, this.self);
        if (words) this.announcer.say(words);
        return true;
      }
      case "knocked_out": {
        const k = msg as unknown as { username: string; by: string; x: number; z: number };
        this.onStruck(k.username, MAX_HEARTS, undefined);
        this.onKnockedOut(k.username, k.x, k.z);
        this.announcer.say(knockoutWords(k, this.self));
        return true;
      }
    }
    return false;
  }

  /** Each frame: your hearts in the HUD, while hurt. */
  update(self: PlayerState | undefined, now = Date.now()): void {
    const hearts = self && this.combatSpace ? heartsShown(self, now) : null;
    if (hearts === this.shownHearts) return;
    this.shownHearts = hearts;
    this.hearts.hidden = hearts === null;
    if (hearts === null) return;
    this.hearts.setAttribute("aria-label", `You have ${heartsLabel(hearts)}`);
    this.hearts.replaceChildren(...Array.from({ length: MAX_HEARTS }, (_, i) => {
      const heart = document.createElement("span");
      heart.className = i < hearts ? "mt-hearts__full" : "mt-hearts__empty";
      heart.textContent = i < hearts ? "♥" : "♡";
      heart.setAttribute("aria-hidden", "true");
      return heart;
    }));
  }
}
