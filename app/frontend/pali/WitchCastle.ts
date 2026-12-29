import type { DirectionKeys } from "../framework/input/KeyboardInput";
import type { MapUsable } from "../framework/grid/Usables";
import type { Vec2 } from "../framework/grid/types";
import type { ModelLibrary } from "../framework/three/ModelLibrary";
import { parseBooks } from "./core/CastleBooks";
import { contraptions, withinReach, type Contraption } from "./core/Contraptions";
import { CALM_SECONDS, isGlide, sights, type GlideKind } from "./core/Glide";
import { bounce, HOP_SECONDS, hopAt, LAND_SECONDS, landing, PUSH_SECONDS, type Hop } from "./core/Hop";
import { itemPhrase, parseItems } from "./core/Items";
import { Ladder } from "./core/Ladder";
import type { MapData } from "./core/MapData";
import { outfitWords, parseOutfit, type Outfit } from "./core/Outfits";
import type { Figure } from "./render/Figure";
import { playGlide } from "./render/GlideView";
import type { PaliView } from "./render/PaliView";
import type { Studio } from "./render/Studio";
import type { PanelEars } from "./ui/ConversationPanel";
import { ChoiceDialog } from "./ui/castle/ChoiceDialog";
import { LadderPad, type LadderMove } from "./ui/castle/LadderPad";
import { LibraryDialog } from "./ui/castle/LibraryDialog";
import { SewingDialog } from "./ui/castle/SewingDialog";
import { parseStorage, StorageDialog } from "./ui/castle/StorageDialog";

const LADDER_TOP = 1.05; // how high you stand at the top of it
const RUNGS = 1.6; // cells a second, up and down
const ROLL = 3; // cells a second, along its rail
const NORTH = Math.PI; // facing the shelves

/** How you came into a room, if not by walking (a page's data-landed). */
export type Landing = "zip" | "slide" | "pole";

/** What to say on coming in like that. */
export const LANDINGS: Readonly<Record<Landing, string>> = {
  zip: "Boing! You land on the green cushion.", slide: "Boing! You land on the green cushion.", pole: "Wheee! Down the pole, into the dark. A secret cave!",
};

/** What the castle needs of the world (PaliGame). */
export interface Visitor {
  readonly figure: Figure;
  readonly map: MapData;
  readonly still: boolean;
  /** Your model, and what you're wearing. */
  readonly model: string;
  outfit: Outfit;
  /** Puts you somewhere, facing some way. */
  place(at: Vec2, facing: number): void;
  perform(action: string, data?: Record<string, unknown>): void;
  note(sentences: readonly string[], pictures?: readonly string[]): void;
  /** What's in reach may have changed. */
  offer(): void;
  setBar(name: string, open: boolean): void;
  /** Where you're off to: nothing else happens here now. */
  leaving(): void;
  /** Off to another map's page. */
  go(slug: string, how: Record<string, string>): void;
  leave(): void;
}

/** What the toys say, by their cell's model use and name. */
const TOYS: Readonly<Record<string, readonly [on: string, off: string]>> = {
  "paper-lever": ["Whoosh! Toilet paper of every colour comes down.", "Up it goes again."],
  "bubble-shower": ["Bubbles! No water, only bubbles.", "The last bubble pops."],
  teapot: ["You lift the lid… and out comes a genie! “Du thé ?”", "The genie yawns, and goes back into the teapot."],
};
const SILLY = [
  "The toilet winks at you. “Non, non, non !” It isn't that sort of toilet.", "You lift the lid. Somebody inside says “Occupé !”", "The toilet has a hat on. It's very proud of it.",
];

/**
 * The witch's castle, in the browser (the server's half: Pali::CastleActions):
 * the drawbridge and the hollow wall, ziplines and the slide, the trampoline
 * and the ladders, its books, its chest, its sewing table and its toys. On
 * every map of the dream realm, though only the castle's have anything for it.
 */
export class WitchCastle {
  private readonly things: Map<string, Contraption>;
  private ladder: Ladder | null = null;
  /** Holding on to it: where you are, between rungs. */
  private climbing: { x: number; y: number } | null = null;
  private hop: { readonly hop: Hop; seconds: number } | null = null;
  private falling: number | null = null;
  private readonly shown = new Set<string>();
  private jokes = 0;
  private readonly pad: LadderPad;
  private readonly ways: ChoiceDialog;
  private readonly doors: ChoiceDialog;
  private readonly library: LibraryDialog;
  private readonly storage: StorageDialog;
  private readonly sewing: SewingDialog;
  /** The cupboard, or the zipline, you're at. */
  private at: Vec2 = { x: 0, z: 0 };
  private door = "";

  constructor(
    private readonly host: HTMLElement, usables: unknown, private readonly you: Visitor, private readonly view: PaliView, private readonly models: ModelLibrary,
    private readonly urls: { readonly assets: string; map(slug: string): string }, studio: Studio | null, ears: () => PanelEars | null, voice: { speak(text: string): void; stop(): void } | null,
  ) {
    this.things = contraptions(usables);
    this.pad = new LadderPad(host);
    this.pad.onMove = (move) => this.climb(move);
    this.ways = new ChoiceDialog(host, "ways", "On va où ?", "Where to?");
    this.doors = new ChoiceDialog(host, "castles", "Quel château ?", "Which castle?");
    this.library = new LibraryDialog(host, studio, ears(), voice);
    this.library.onRead = (said) => this.you.perform("read_page", { ...said });
    this.storage = new StorageDialog(host, urls.assets);
    this.storage.onStow = (item) => this.you.perform("stow", { ...this.at, item });
    this.storage.onFetch = (item) => this.you.perform("fetch", { ...this.at, item });
    this.sewing = new SewingDialog(host, ears());
    this.sewing.onDescribed = (text) => this.you.perform("dress", { text });
    for (const { dialog } of [this.ways, this.doors, this.library, this.storage, this.sewing]) dialog.addEventListener("close", () => this.you.leave());
    for (const thing of this.things.values()) if (thing.rail) this.ladder = Ladder.on(thing.rail, thing.z);
  }

  /** Before the world is drawn: what comes and goes is away. */
  begin(): void {
    for (const { shows } of this.things.values()) if (shows) this.view.setObjectShown(shows.x, shows.z, false);
  }

  /** You come out of the zipline or the slide, over the cushion (or down the pole). */
  land(how: Landing): void {
    this.you.note([LANDINGS[how]]);
    if (!this.you.still) this.falling = 0;
  }

  /** Up on something, and so able to reach what's high. */
  get raised(): boolean {
    return this.ladder?.up === true || this.you.map.heightAt(this.you.figure.position) > 0;
  }

  /** Where the server should think you are: at the ladder's foot, while you're on it. */
  get foot(): Vec2 | null {
    return this.climbing && this.ladder ? this.ladder.foot : null;
  }

  /** +usables+ as they are now: in reach from here, and the ladder where it's been slid to. */
  offered(usables: readonly MapUsable[]): MapUsable[] {
    const raised = this.raised;
    return usables.flatMap((u) => {
      const thing = this.things.get(`${u.x},${u.z}`);
      if (!thing) return [u];
      if (this.climbing && (thing.rail || !thing.high)) return [];
      if (!withinReach(thing, raised)) return [];
      return [thing.rail && this.ladder ? { ...u, x: this.ladder.x } : u];
    });
  }

  /** Whether the thing at +cell+ is too high up to reach from here. */
  tooHigh(cell: Vec2): boolean {
    return this.things.get(`${cell.x},${cell.z}`)?.high === true && !this.raised;
  }

  /** Each frame: true while you're in the air or on the ladder, and can't walk. */
  update(dt: number, keys: DirectionKeys): boolean {
    if (this.hop) return this.leap(this.hop, dt);
    if (this.falling !== null) {
      this.falling += dt / LAND_SECONDS;
      const { x, z } = this.you.figure.position;
      this.you.figure.setHeight(this.you.map.heightAt({ x, z }), bounce(this.falling));
      if (this.falling >= 1) this.falling = null;
      return this.falling !== null;
    }
    if (!this.climbing || !this.ladder) return false;
    this.cling(dt);
    if (this.settled) for (const move of ["left", "right", "up", "down"] as const) if (keys[move]) {
      if (move === "down" && !this.ladder.up && this.held) break; // the key that brought you down doesn't take you off, too
      this.held = move === "down";
      this.climb(move);
      return this.climbing !== null;
    }
    if (!keys.down) this.held = false;
    return true;
  }

  private held = false;

  /** Uses a thing of the castle's; false if it isn't one. */
  use(usable: MapUsable): boolean {
    const thing = this.things.get(`${usable.x},${usable.z}`) ?? (usable.kind === "climb" ? [...this.things.values()].find((t) => t.rail) : undefined);
    const cell = { x: usable.x, z: usable.z };
    switch (usable.kind) {
      case "lever": this.you.perform("pull", cell); break;
      case "glide":
        this.at = cell;
        this.ways.ask((thing?.ways ?? []).map(({ to, label }) => ({ key: to, words: label, lang: "fr", english: `To: ${label}` })), (to) => this.you.perform("glide", { ...this.at, to }));
        break;
      case "hop": if (thing?.hop) this.jump(thing.hop); break;
      case "climb": this.mount(); break;
      case "play": if (thing?.shows) this.toggle(cell, thing.shows); break;
      case "bathe":
        this.you.figure.gesture("emote-yes");
        this.you.note(["You splash about in gold coins. Cling, clang! They tickle, and they're a bit cold."]);
        break;
      case "cuddle":
        this.you.figure.gesture("holding-both");
        this.you.note(["You cuddle the bunny. It's very soft, and its hat falls over one ear."]);
        break;
      case "silly": this.you.note([SILLY[this.jokes++ % SILLY.length]]); break;
      case "mix": this.you.perform("mix", cell); break;
      case "spread": this.you.perform("spread", cell); break;
      case "books": this.you.perform("shelf"); break;
      case "store":
        this.at = cell;
        this.you.perform("storage", cell);
        break;
      case "sew": this.sewing.open(); break;
      default: return false;
    }
    return true;
  }

  /** At the castle's own door: whose castle will it be? */
  knock(door: string): void {
    this.door = door;
    this.you.perform("knock");
  }

  /** Handles the channel's castle messages; false for anything else. */
  receive(msg: Record<string, unknown>): boolean {
    switch (msg.type) {
      case "bar": {
        const name = this.you.map.barAt(Number(msg.x), Number(msg.z));
        if (!name) return true;
        this.you.setBar(name, msg.open === true);
        if (name === "pont-levis") this.you.note([msg.open === true ? "Creak, creak… The drawbridge comes down." : "Creak, creak… The drawbridge goes up."]);
        return true;
      }
      case "doors": {
        const doors = (Array.isArray(msg.doors) ? msg.doors : []) as { key: string; name: string; own: boolean }[];
        const enter = (host: string) => this.you.go(this.door, { chez: host });
        if (doors.length < 2) enter(doors[0]?.key ?? "");
        else this.doors.ask(doors.map(({ key, name, own }) => (own ? { key, words: "Mon château", lang: "fr", english: "My castle" } : { key, words: name, lang: "", english: `${name}'s castle` })), enter);
        return true;
      }
      case "glide":
        if (isGlide(msg.by) && typeof msg.to === "string") void this.glide(msg.by, msg.to);
        return true;
      case "not_mixed": {
        const missing = parseItems(msg.missing);
        this.you.note([missing.length > 0 ? `The mortar is ready. You still need ${missing.map(itemPhrase).join(" and ")}.` : "The mortar is clean and empty. The big book has a recipe for it."], missing.map((i) => i.picture));
        return true;
      }
      case "hollow":
        this.you.note(["Knock, knock… The wall sounds hollow! And there's a star on it. Perhaps a little magic powder would show why."]);
        return true;
      case "shelf":
        this.library.show(parseBooks(msg.books));
        return true;
      case "page":
        this.library.answered({ book: String(msg.book), page: Number(msg.page), read: msg.read === true, ended: msg.ended === true });
        return true;
      case "storage":
        this.storage.show(parseStorage(msg));
        return true;
      case "not_dressed":
        this.sewing.puzzled();
        return true;
    }
    return false;
  }

  /** What you've made is on you. */
  dressed(json: unknown): void {
    this.you.outfit = parseOutfit(json);
    this.sewing.dialog.close();
    this.you.figure.wear(this.you.outfit);
    this.you.figure.gesture("emote-yes");
    this.you.note([outfitWords(this.you.outfit)]);
  }

  private pushing = 0;

  /**
   * Each frame, on foot: pushing at the edge of a high place for a moment
   * hops you down off it (or off its springboard, if that's what's there).
   * Not where something lies that you may be turning to.
   */
  push(dt: number, dir: Vec2, stopped: boolean, free: (cell: Vec2) => boolean, thingAt: (cell: Vec2) => MapUsable | undefined): void {
    const { figure: { position: from }, map } = this.you;
    const length = Math.hypot(dir.x, dir.z);
    if (!stopped || length === 0 || map.heightAt(from) <= 0) return void (this.pushing = 0);
    const ahead = thingAt({ x: Math.round(from.x + dir.x / length), z: Math.round(from.z + dir.z / length) });
    if (ahead && ahead.kind !== "hop") return void (this.pushing = 0);
    this.pushing += dt;
    if (this.pushing < PUSH_SECONDS) return;
    this.pushing = 0;
    const to = (ahead && this.things.get(`${ahead.x},${ahead.z}`)?.hop) ?? landing(from, dir, free, (cell) => map.heightAt(cell));
    if (to) this.jump(to);
  }

  /** Hops down towards a place on the floor; false if you're not high up, or it isn't on the floor. */
  hopDown(target: Vec2, free: (cell: Vec2) => boolean): boolean {
    const { figure: { position: from }, map } = this.you;
    if (this.climbing || this.hop || map.heightAt(target) > 0) return false;
    const to = landing(from, { x: target.x - from.x, z: target.z - from.z }, free, (cell) => map.heightAt(cell));
    if (to) this.jump(to);
    return to !== null;
  }

  private toggle(cell: Vec2, shows: Vec2): void {
    const key = `${shows.x},${shows.z}`, on = !this.shown.has(key);
    if (on) this.shown.add(key);
    else this.shown.delete(key);
    this.view.setObjectShown(shows.x, shows.z, on);
    const model = this.you.map.objects.find((o) => o.x === cell.x && o.z === cell.z && TOYS[o.model])?.model ?? "";
    const words = TOYS[model]?.[on ? 0 : 1];
    if (words) this.you.note([words]);
  }

  private jump(to: Vec2): void {
    const { figure, map, still } = this.you;
    const from = figure.position, facing = Math.atan2(to.x - from.x, to.z - from.z);
    if (still) return this.arrive(to, facing);
    this.you.place(from, facing);
    figure.gesture("jump");
    this.hop = { hop: { from: { ...from, y: map.heightAt(from) }, to: { ...to, y: map.heightAt(to) } }, seconds: 0 };
  }

  private leap(now: { readonly hop: Hop; seconds: number }, dt: number): boolean {
    now.seconds += dt;
    const { x, y, z } = hopAt(now.hop, now.seconds / HOP_SECONDS), { from, to } = now.hop;
    const facing = Math.atan2(to.x - from.x, to.z - from.z);
    if (now.seconds < HOP_SECONDS) {
      this.you.place({ x, z }, facing);
      this.you.figure.setHeight(y);
      return true;
    }
    this.hop = null;
    this.arrive(to, facing);
    return false;
  }

  private arrive(to: Vec2, facing: number): void {
    this.you.place({ x: to.x, z: to.z }, facing);
    this.you.offer();
    if (this.you.map.heightAt(to) > 0) this.you.note(["Up you go! To get down again, just walk off the edge."]);
  }

  /** On to the ladder: it's where you are, from now on. */
  private mount(): void {
    if (!this.ladder) return;
    this.climbing = { x: this.ladder.x, y: 0 };
    this.held = true;
    this.pad.element.hidden = false;
    this.you.place(this.ladder.at, NORTH);
    this.you.offer();
    this.climb("up");
    this.you.note(["You climb the ladder. Left and right slide it along; down takes you off."]);
  }

  private climb(move: LadderMove): void {
    if (!this.ladder || !this.climbing) return;
    if (move === "down" && !this.ladder.up) return this.dismount();
    const from = this.ladder;
    this.ladder = move === "up" || move === "down" ? from.climbed(move === "up") : from.slid(move === "left" ? -1 : 1);
    if (this.ladder !== from) this.you.offer();
  }

  private dismount(): void {
    if (!this.ladder) return;
    const { foot } = this.ladder;
    this.climbing = null;
    this.pad.element.hidden = true;
    this.you.figure.setHeight(0);
    this.you.place(foot, NORTH);
    this.you.offer();
  }

  /** You and the ladder go where it's been told to. */
  private cling(dt: number): void {
    const { climbing, ladder } = this;
    if (!climbing || !ladder) return;
    const near = (at: number, to: number, by: number) => (this.you.still ? to : at < to ? Math.min(to, at + by) : Math.max(to, at - by));
    climbing.x = near(climbing.x, ladder.x, ROLL * dt);
    climbing.y = near(climbing.y, ladder.up ? LADDER_TOP : 0, RUNGS * dt);
    this.view.slideTo({ x: this.railStart, z: ladder.at.z }, climbing.x);
    this.you.place({ x: climbing.x, z: ladder.at.z + 0.25 }, NORTH);
    this.you.figure.setHeight(0, climbing.y);
  }

  private get railStart(): number {
    return [...this.things.values()].find((t) => t.rail)?.x ?? 0;
  }

  private get settled(): boolean {
    return this.climbing !== null && this.ladder !== null && this.climbing.x === this.ladder.x && this.climbing.y === (this.ladder.up ? LADDER_TOP : 0);
  }

  /** The server has already put you in +to+: the ride there, and then its page. */
  private async glide(by: GlideKind, to: string): Promise<void> {
    const label = [...this.things.values()].flatMap((t) => t.ways).find((w) => w.to === to)?.label ?? "";
    this.you.leaving();
    this.you.note([by === "zip" ? `Wheee! Down the zipline, to ${label}.` : `Wheee! Down the slide, to ${label}.`]);
    if (this.you.still) await new Promise((resolve) => window.setTimeout(resolve, CALM_SECONDS * 1000));
    else await playGlide(this.host, this.models, { kind: by, rider: this.you.model, outfit: this.you.outfit, from: sights(this.you.map.objects.map((o) => o.model)), to: sights(await this.modelsOf(to)) }).catch((error: unknown) => console.warn("[Pali] the glide", error));
    this.you.go(to, { by });
  }

  private async modelsOf(slug: string): Promise<string[]> {
    try {
      const json = (await (await fetch(this.urls.map(slug), { headers: { Accept: "application/json" } })).json()) as { map_data?: { objects?: { model: string }[] } };
      return (json.map_data?.objects ?? []).map((o) => o.model);
    } catch {
      return [];
    }
  }
}

/** Whether +to+ is the castle's own door, seen from its grounds. */
export const isCastleDoor = (from: string, to: string): boolean => from === "chateau" && to.startsWith("chateau-");
