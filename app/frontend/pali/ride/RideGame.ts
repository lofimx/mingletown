import { ModelLibrary } from "../../framework/three/ModelLibrary";
import { Announcer } from "../../framework/ui/Announcer";
import { fanfare, smallFanfare } from "../core/Fanfare";
import { merveille } from "../core/Merveilles";
import { Studio } from "../render/Studio";
import { VOICE_KEY, voiceOn, type WorldSpeech } from "../speech/core/Speaking";
import { FanfarePlayer } from "../speech/FanfarePlayer";
import { Ears } from "../speech/Ears";
import { WorldVoice } from "../speech/WorldVoice";
import { MerveilleCard } from "../ui/MerveilleCard";
import { button, sheet } from "../ui/sheet";
import { VoiceChoice } from "../ui/VoiceChoice";
import { HALFWAY, Journey, type SpeedTable } from "./core/Journey";
import { zoneAt } from "./core/Scenery";
import { OrderDialog, type Dish, type Line, type Served } from "./OrderDialog";
import { Remote, type Button } from "./Remote";
import { RideView } from "./RideView";

export interface RideConfig {
  readonly assetsUrl: string;
  /** Where it's kept, and what's asked of it: /pali/spaces/<slug>/ride. */
  readonly url: string;
  readonly ride: unknown;
  readonly seconds: SpeedTable;
  /** Where it's going. */
  readonly destination: string;
  /** Your character's model. */
  readonly character: string;
  readonly kitchen: Readonly<Record<"meal" | "snack", { readonly question: Line; readonly menu: readonly Dish[] }>>;
  readonly speech: WorldSpeech;
  readonly hearing: { readonly url: string; readonly keepUrl: string | null; readonly maxSeconds: number } | null;
}

const REPORT_EVERY = 4; // seconds
const LAPSE = 4; // seconds the Exit's timelapse takes
const LONGEST = 1; // seconds one frame may stand for: after a stall, the train doesn't leap
const STILLS = 20; // views of the way, under reduced motion

/**
 * The underground rollercoaster (plans/2026-12-26-6-underground-ride.md):
 * the journey (core/Journey) run by the clock, drawn (RideView) and worked
 * from a big remote (Remote). The server keeps how it's going, so closing
 * the page only pauses it; so does hiding the tab.
 */
export class RideGame {
  private readonly announcer: Announcer;
  private readonly fanfares = new FanfarePlayer();
  private readonly voice: WorldVoice;
  private readonly remote: Remote;
  private readonly orders: OrderDialog;
  private readonly found: { dialog: HTMLDialogElement; card: MerveilleCard };
  private readonly reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  private readonly csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? "";
  private journey: Journey;
  private view: RideView | null;
  private last = 0;
  private unreported = 0;
  private ordering: "meal" | "snack" = "meal";
  /** The Exit was pressed: how far it was then, and seconds since. */
  private lapse: { from: number; for: number } | null = null;
  private leaving = false;

  constructor(private readonly root: HTMLElement, private readonly config: RideConfig) {
    this.journey = Journey.parse(config.ride, config.seconds);
    this.announcer = new Announcer(root);
    this.voice = new WorldVoice(config.speech, "fr-FR", VoiceChoice.current());
    const library = new ModelLibrary(config.assetsUrl);
    this.view = RideView.open(root.querySelector<HTMLElement>("[data-scene]")!, library);
    this.remote = new Remote(root.querySelector<HTMLElement>("[data-remote]")!, (b) => this.press(b));
    const { hearing } = config;
    const ears = hearing && typeof MediaRecorder !== "undefined" && navigator.mediaDevices ? new Ears({ ...hearing, csrf: this.csrf }, { source: "order", language: "fr" }) : null;
    this.orders = new OrderDialog(root, config.assetsUrl, ears, (what) => this.order(what), (text) => this.say(text));
    this.found = this.merveilleDialog(Studio.open(library, () => this.reducedMotion.matches));
    for (const dialog of [this.orders.dialog, this.found.dialog]) dialog.addEventListener("close", () => this.voice.stop());
  }

  start(): void {
    this.remote.show(this.journey);
    this.root.dataset.ready = "true";
    this.announcer.say(this.journey.progress > 0 ? `Your ride goes on, through ${zoneAt(this.journey.progress).name}.` : `All aboard! The train leaves for ${this.config.destination}.`);
    void this.view?.load(this.config.character).then(() => (this.root.dataset.loaded = "true"));
    document.addEventListener("visibilitychange", () => {
      this.last = 0;
      if (document.hidden) void this.report(true);
    });
    window.addEventListener("pageshow", (e) => e.persisted && window.location.reload()); // come back to with Back: how is it now?
    window.addEventListener("pagehide", () => void this.report(true));
    requestAnimationFrame((t) => this.frame(t));
  }

  /** Something's open over the ride. */
  private get busy(): boolean {
    return this.orders.dialog.open || this.found.dialog.open;
  }

  private frame(now: number): void {
    const dt = this.last ? Math.min(LONGEST, (now - this.last) / 1000) : 0;
    this.last = now;
    const still = this.reducedMotion.matches;
    if (this.lapse) this.goOn(dt);
    else if (!this.leaving) this.travel(dt);
    const seen = still ? this.journey.at(Math.floor(this.journey.progress * STILLS) / STILLS) : this.journey;
    try {
      this.view?.draw(seen, dt, still);
    } catch (error) { // the picture's gone (a lost context): the ride isn't
      console.warn("[Pali] the ride can't be drawn", error);
      this.view = null;
    }
    requestAnimationFrame((t) => this.frame(t));
  }

  private travel(dt: number): void {
    const before = this.journey;
    this.journey = before.after(dt);
    this.unreported += dt;
    if (before.progress < HALFWAY && this.journey.halfway && !this.journey.has("merveille")) {
      this.announcer.say("Halfway. The egg is ready.");
      if (!this.journey.asleep) void this.fanfares.play(smallFanfare("fr"));
    }
    this.remote.show(this.journey);
    if (this.journey.arrived) return this.busy ? undefined : void this.arrive(); // the train waits while you order
    if (this.unreported >= REPORT_EVERY) void this.report();
  }

  /** The Exit's timelapse: the rest of the way in a few seconds. */
  private goOn(dt: number): void {
    const lapse = this.lapse!;
    lapse.for += dt;
    const t = Math.min(1, lapse.for / LAPSE);
    this.journey = this.journey.at(lapse.from + (1 - lapse.from) * t * t * (3 - 2 * t));
    this.remote.show(this.journey);
    if (t < 1) return;
    this.lapse = null;
    void this.arrive();
  }

  private press(pressed: Button): void {
    if (this.leaving) return;
    switch (pressed) {
      case "exit": return this.exit();
      case "meal":
      case "snack": return this.ask(pressed);
      case "merveille": return void this.open();
    }
    this.journey = this.journey.press(pressed);
    this.remote.show(this.journey);
    if (pressed === "asleep") {
      this.announcer.say(this.journey.asleep ? "You lie down with your bunny and your blanket. Sleep well." : "You wake up, back in the front car.");
      this.remote.focus(this.journey.asleep ? "wake" : "asleep");
    }
    void this.report();
  }

  private exit(): void {
    this.leaving = true;
    this.announcer.say(`Straight to ${this.config.destination}.`);
    if (this.reducedMotion.matches) return void this.arrive();
    this.lapse = { from: this.journey.progress, for: 0 };
  }

  private async arrive(): Promise<void> {
    this.leaving = true;
    this.announcer.say(`You're there: ${this.config.destination}.`);
    void this.fanfares.play(smallFanfare("fr"));
    const answer = await this.send("arrival");
    if (typeof answer?.url === "string") return window.location.assign(answer.url);
    if (answer?.error === "no_ride") return window.location.assign(this.config.url); // it's over (in another tab): wherever that leads
    this.announcer.say("The doors are stuck. Trying again…");
    window.setTimeout(() => void this.arrive(), 3000);
  }

  private ask(kind: "meal" | "snack"): void {
    if (this.journey.refusal(kind)) return this.refuse(kind);
    this.ordering = kind;
    const { question, menu } = this.config.kitchen[kind];
    this.orders.open(question, menu);
  }

  private async order(what: { dish: string } | { text: string }): Promise<Served | null> {
    const answer = await this.send("order", { kind: this.ordering, ...what });
    const say = answer?.say as Line | undefined;
    if (!say) return null;
    this.journey = this.journey.given(answer!.ride);
    this.remote.show(this.journey);
    const item = answer!.item as { key: string; name: string; picture: string; words: { fr: string } } | null;
    if (item) void this.fanfares.play(smallFanfare("fr"));
    return { say, dish: item && { key: item.key, name: item.name, word: item.words.fr, picture: item.picture } };
  }

  /** The egg opens: this trip's merveille. */
  private async open(): Promise<void> {
    if (this.journey.refusal("merveille")) return this.refuse("merveille");
    await this.report(); // so the server knows it's halfway too
    const answer = await this.send("merveille");
    const given = merveille((answer?.merveille as { key?: unknown } | undefined)?.key);
    if (!given) return this.announcer.say("The egg won't open yet. Try again in a moment.");
    this.journey = this.journey.given(answer!.ride);
    this.remote.show(this.journey);
    this.found.card.show(given);
    this.found.dialog.showModal();
    void this.fanfares.play(fanfare("fr"));
    window.setTimeout(() => this.found.dialog.open && this.say(`${given.name} ! ${given.line}`), 1800);
  }

  private refuse(what: "meal" | "snack" | "merveille"): void {
    this.announcer.say(this.journey.refusal(what) === "early" ? "The egg opens halfway." : what === "merveille" ? "You have this trip's merveille. See it in your Character Screen." : `You've had your ${what}: it's in your bag.`);
  }

  private merveilleDialog(studio: Studio | null): { dialog: HTMLDialogElement; card: MerveilleCard } {
    const { dialog, heading } = sheet(this.root, "merveille", "Une merveille !");
    heading.lang = "fr";
    const card = new MerveilleCard(studio, this.config.assetsUrl, (text) => this.speak(text));
    const thanks = button("Merci !", () => dialog.close());
    thanks.lang = "fr";
    thanks.title = "Thank you!";
    thanks.autofocus = true;
    dialog.append(card.element, thanks);
    return { dialog, card };
  }

  /** Said aloud by itself, if voices are on. */
  private say(text: string): void {
    let on = true;
    try {
      on = voiceOn(window.localStorage.getItem(VOICE_KEY));
    } catch { /* storage refused: on */ }
    if (on) this.speak(text);
  }

  private speak(text: string): void {
    void this.voice.speak({ text, code: "fr" }, null, { slow: true });
  }

  /** Tells the server how it's going; +leaving+: as the page goes away. */
  private async report(leaving = false): Promise<void> {
    if (this.leaving) return;
    this.unreported = 0;
    const answer = await this.send("", this.journey.report(), leaving);
    if (answer?.error === "no_ride" && !this.leaving) { // it ended in another tab
      this.leaving = true;
      window.location.assign(this.config.url);
    }
  }

  /** What the server answers, or null if it can't be reached. */
  private async send(action: string, body: object = {}, keepalive = false): Promise<Record<string, unknown> | null> {
    try {
      const response = await fetch(action ? `${this.config.url}/${action}` : this.config.url, {
        method: action ? "POST" : "PATCH", body: JSON.stringify(body), keepalive,
        headers: { "Content-Type": "application/json", Accept: "application/json", "X-CSRF-Token": this.csrf },
      });
      return (await response.json()) as Record<string, unknown>;
    } catch (error) {
      console.warn("[Pali] the ride couldn't be reached", error);
      return null;
    }
  }
}
