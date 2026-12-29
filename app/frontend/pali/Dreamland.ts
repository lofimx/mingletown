import { inReach } from "../framework/grid/ActionTarget";
import { heartsLabel, heartsShown, MAX_HEARTS } from "../framework/grid/Fights";
import type { MapUsable } from "../framework/grid/Usables";
import type { Vec2 } from "../framework/grid/types";
import type { Walkability } from "../framework/grid/Walkability";
import type { ModelLibrary } from "../framework/three/ModelLibrary";
import type { Announcer } from "../framework/ui/Announcer";
import { icon } from "../framework/ui/icons";
import { tooltip } from "../framework/ui/Tooltip";
import { parseItem, type Item } from "./core/Items";
import type { LanguageCode } from "./core/Languages";
import { distance, foughtWords, Monster, parseFought, type MonsterSpec } from "./core/Monsters";
import { Breath } from "./core/Breath";
import { said } from "./core/Spells";
import { Figure } from "./render/Figure";
import { FireMark } from "./render/FireMark";
import type { PaliView } from "./render/PaliView";
import type { SpellBook } from "./ui/SpellBook";

const SWING_MS = 1100; // a little over the server's second (Framework::Health::ATTACK_EVERY)
const STRIKE_FROM = 4.5; // cells: further than any weapon reaches; the server decides

/** What some magic words throw about, in place of stars. */
const GLYPHS: Readonly<Record<string, string>> = { "eau-claire": "💧", "grand-vent": "🍃", pousse: "🌱", "bonne-nuit": "🌙", sesame: "🗝️" };

/** What the dream realm needs of the world (PaliGame). */
export interface Dreamer {
  readonly figure: Figure;
  readonly bag: readonly Item[];
  readonly walk: Walkability;
  face(target: Vec2): void;
  perform(action: string, data: Record<string, unknown>): void;
  note(sentences: readonly string[]): void;
  /** A thing on the map is gone for this player: a spell cleared it, or they took it. */
  remove(x: number, z: number): void;
  /** They took what lay here before: it's gone, but what it lay on isn't. */
  took(x: number, z: number): void;
  /** What waited at +x+, +z+ is done: whoever was waiting for it comes. */
  reveal(x: number, z: number): void;
  /** A bell sounds. */
  chime(note: string): void;
  /** The weapon in your hand, by its item (null: whichever's best). */
  held(weapon: string | null): void;
}

interface Living {
  monster: Monster;
  readonly figure: Figure;
  /** When it's back (ms), once beaten. */
  backAt: number | null;
  /** A great dragon's fire, and where it will land. */
  readonly fire: { breath: Breath; readonly mark: FireMark } | null;
}

/**
 * The dream realm's fights and magic, in the browser (the server's half:
 * Pali::DreamActions). Each player has their own monsters, moved here
 * (core/Monsters) and stopped while a dialog or the menu is open. There's an
 * Attack button (and the attack key) where a map has monsters, hearts while
 * hurt, and the spell book.
 */
export class Dreamland {
  readonly button: HTMLButtonElement;
  private readonly hearts: HTMLElement;
  private readonly living = new Map<string, Living>();
  private hurt: { hearts: number; refill_at?: number } = { hearts: MAX_HEARTS };
  private shownHearts: number | null = null;
  private lastSwing = -Infinity;

  constructor(
    private readonly root: HTMLElement, private readonly announcer: Announcer, private readonly view: PaliView, private readonly spells: SpellBook,
    private readonly you: Dreamer, monsters: readonly MonsterSpec[], library: ModelLibrary, language: LanguageCode,
  ) {
    this.button = Object.assign(document.createElement("button"), { type: "button", className: "mt-attack-button", hidden: monsters.length === 0 });
    this.button.setAttribute("aria-label", "Attaquer");
    this.button.setAttribute("aria-description", "Attack");
    this.button.lang = "fr";
    this.button.dataset.testid = "attack";
    tooltip(this.button, "Attaquer");
    this.button.append(icon("sword"));
    this.button.addEventListener("pointerdown", (e) => e.preventDefault()); // keep focus in the world
    this.button.addEventListener("click", () => this.attack());
    this.hearts = Object.assign(document.createElement("div"), { className: "mt-hearts", hidden: true });
    this.hearts.setAttribute("role", "img");
    this.hearts.dataset.testid = "hearts";
    root.append(this.button, this.hearts);
    this.spells.onCast = (cast) => this.cast(cast);

    for (const spec of monsters) {
      const name = spec.words[language] ?? spec.name;
      const figure = new Figure(name, { username: name, character: spec.id, x: spec.x, z: spec.z, facing: 0 }, true);
      figure.setLabel(name, spec.words[language] ? language : "en");
      void figure.load(library, spec.model);
      view.add(figure.root);
      const fire = spec.breath ? { breath: Breath.of(spec.breath), mark: new FireMark(spec.breath.radius) } : null;
      if (fire) view.add(fire.mark.root);
      this.living.set(`${spec.x},${spec.z}`, { monster: Monster.at(spec), figure, backAt: null, fire });
    }
  }

  /** Each frame, unless you're leaving. */
  update(dt: number, still: boolean, now = Date.now()): void {
    const paused = this.paused();
    for (const each of this.living.values()) {
      if (each.backAt !== null && now >= each.backAt) {
        each.backAt = null;
        each.monster = Monster.at(each.monster.spec);
      }
      each.figure.root.visible = each.backAt === null;
      if (each.backAt === null && !paused) this.move(each, dt);
      this.breathe(each, paused ? 0 : dt, still);
      each.figure.update(paused ? 0 : dt, still);
    }
    this.renderHearts(now);
  }

  /** The attack key or button: at the nearest monster in front of you. */
  attack(now = performance.now()): void {
    if (this.living.size === 0 || now - this.lastSwing < SWING_MS) return;
    this.lastSwing = now;
    const foe = this.nearest(STRIKE_FROM);
    if (foe) this.you.face(foe.monster.position);
    this.you.figure.gesture("attack-melee-right");
    this.you.perform("attack", foe ? this.target(foe) : {});
  }

  /** The action button on something a spell clears: the spell book, if you know any. */
  approach(words: string, knowsAny: boolean): void {
    this.you.note([words]);
    if (knowsAny) this.spells.open();
  }

  /** Handles the channel's dream messages; false for anything else. */
  receive(msg: Record<string, unknown>): boolean {
    switch (msg.type) {
      case "deeds":
        for (const deed of (Array.isArray(msg.deeds) ? msg.deeds : []) as { x: number; z: number; kind: string; back_at?: number }[]) {
          const living = this.living.get(`${deed.x},${deed.z}`);
          if (deed.kind === "befriended") this.befriended(deed);
          else if (deed.kind === "taken") this.you.took(deed.x, deed.z);
          else if (deed.kind !== "beaten") this.you.remove(deed.x, deed.z);
          else if (living) living.backAt = deed.back_at ?? null;
        }
        return true;
      case "fought":
        this.fought(msg);
        return true;
      case "missed":
        this.announcer.say("Nobody's in reach.");
        return true;
      case "spell": {
        const spell = parseItem(msg.item);
        const cleared = msg.cleared as { x: number; z: number } | undefined;
        this.sparkle(cleared ?? (msg.fought as Vec2 | undefined) ?? this.you.figure.position, spell?.key ?? "");
        if (cleared) {
          this.you.remove(cleared.x, cleared.z);
          this.you.note(["It works! The way is open."]);
        } else if (msg.fought) this.fought(msg.fought, true);
        else this.you.note(["Pretty sparkles… but nothing here needed that word."]);
        return true;
      }
      case "fizzled":
        this.you.note([msg.reason === "resting" ? "Catch your breath, and say it again." : "Nothing happens. That isn't a magic word you know."]);
        return true;
      case "held":
        this.you.held(typeof msg.weapon === "string" ? msg.weapon : null);
        return true;
      case "rang": {
        this.you.chime(String(msg.note));
        this.sparkle(msg as unknown as Vec2, "bell");
        const opened = msg.opened as Vec2 | null;
        if (opened) {
          this.you.remove(opened.x, opened.z);
          this.you.note(["The stone door grinds open."]);
        } else this.announcer.say("The bell rings, long and clear.");
        return true;
      }
      case "hurt":
        this.hurt = { hearts: Number(msg.hearts), refill_at: Number(msg.refill_at) };
        this.announcer.say(`Ouch! You have ${heartsLabel(this.hurt.hearts)}.`);
        return true;
    }
    return false;
  }

  /** You've eaten: every heart is back. */
  fed(): void {
    this.hurt = { hearts: MAX_HEARTS };
  }

  private cast(cast: { spell: string } | { text: string }): void {
    if ("text" in cast && !said(cast.text, this.you.bag)) {
      this.you.note(["Nothing happens. That isn't a magic word you know."]);
      return;
    }
    const foe = this.nearest(STRIKE_FROM);
    if (foe) this.you.face(foe.monster.position);
    this.you.figure.gesture("give");
    this.you.perform("cast", { ...cast, ...(foe ? this.target(foe) : {}) });
  }

  private move(each: Living, dt: number): void {
    const before = each.monster;
    const { monster, struck } = before.step(this.you.figure.position, dt, this.you.walk);
    each.monster = monster;
    each.figure.setState(monster.position.x, monster.position.z, monster.facing);
    if (!before.after && monster.after) this.announcer.say(`Watch out: a ${monster.spec.name} is coming!`);
    if (before.mode !== "windup" && monster.mode === "windup") each.figure.gesture("attack-melee-right");
    if (struck) this.you.perform("struck", { x: monster.spec.x, z: monster.spec.z });
  }

  /** The great dragon's fire: the ground glows where you stand, and then it lands. */
  private breathe(each: Living, dt: number, still: boolean): void {
    const { fire, monster, figure } = each;
    if (!fire) return;
    const { breath, marked, landed } = fire.breath.step(figure.position, this.you.figure.position, dt, each.backAt === null && monster.after);
    fire.breath = each.backAt === null ? breath : Breath.of(breath.spec);
    if (marked) {
      figure.gesture("emote-no");
      this.announcer.say("The ground glows red under you. Move!");
    }
    if (landed === "hit") this.you.perform("struck", { x: monster.spec.x, z: monster.spec.z });
    fire.mark.show(fire.breath.mark, fire.breath.heat, still);
  }

  /** A friend now: no longer a monster, but someone to talk to. */
  private befriended(at: Vec2): void {
    const living = this.living.get(`${at.x},${at.z}`);
    if (living) living.backAt = Infinity;
    this.button.hidden = [...this.living.values()].every((l) => l.backAt === Infinity);
    this.you.reveal(at.x, at.z);
  }

  private fought(json: unknown, magic = false): void {
    const fought = parseFought(json);
    const each = fought && this.living.get(`${fought.x},${fought.z}`);
    if (!fought || !each) return;
    if (fought.hit) {
      each.monster = each.monster.dazed();
      each.figure.gesture("emote-no");
    }
    const { spec } = each.monster;
    const words = magic && spec.boss && !fought.hit ? `The ${spec.name} doesn't hear you. She isn't tired enough to talk.` : foughtWords(fought, spec);
    for (const { x, z } of fought.opened) this.you.remove(x, z);
    if (fought.beaten) {
      this.sparkle(each.figure.position, "beaten");
      each.backAt = Number((json as Record<string, unknown>).back_at) || Infinity;
      this.you.figure.gesture("emote-yes");
    }
    if (fought.befriended) this.befriended(fought);
    this.you.note([words]);
  }

  private nearest(within: number): Living | undefined {
    const at = this.you.figure.position;
    return [...this.living.values()].filter((l) => l.backAt === null && distance(l.figure.position, at) <= within + l.monster.spec.size)
      .sort((a, b) => distance(a.figure.position, at) - distance(b.figure.position, at))[0];
  }

  private target({ monster, figure }: Living): Record<string, unknown> {
    return { x: monster.spec.x, z: monster.spec.z, near: figure.position };
  }

  /** The world waits while you read, talk or choose. */
  private paused(): boolean {
    return this.root.querySelector("dialog[open], .pl-menu:popover-open") !== null;
  }

  /** A burst of stars where magic happened (they only fade under reduced motion: pali.css). Decorative. */
  private sparkle(at: Vec2, kind: string): void {
    const stars = Object.assign(document.createElement("div"), { className: "pl-sparkle" });
    stars.dataset.kind = kind;
    stars.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 8; i++) {
      const star = Object.assign(document.createElement("span"), { textContent: GLYPHS[kind] ?? "✦" });
      star.style.setProperty("--turn", `${i * 45}deg`);
      stars.append(star);
    }
    const label = this.view.addLabel(stars, at);
    window.setTimeout(() => this.view.remove(label), 1200);
  }

  private renderHearts(now: number): void {
    const hearts = heartsShown({ fighting: true, ...this.hurt }, now);
    if (hearts === this.shownHearts) return;
    if (this.shownHearts !== null && hearts === null) this.announcer.say("Your hearts are full again.");
    this.shownHearts = hearts;
    this.hearts.hidden = hearts === null;
    if (hearts === null) return;
    this.hearts.setAttribute("aria-label", `You have ${heartsLabel(hearts)}`);
    this.hearts.replaceChildren(...Array.from({ length: MAX_HEARTS }, (_, i) => {
      const heart = Object.assign(document.createElement("span"), { className: i < hearts ? "mt-hearts__full" : "mt-hearts__empty", textContent: i < hearts ? "♥" : "♡" });
      heart.setAttribute("aria-hidden", "true");
      return heart;
    }));
  }
}

/** The nearest of +usables+ of +kind+ to +at+, one in reach first. */
export function nearestOf(usables: readonly MapUsable[], kind: string, at: Vec2): MapUsable | undefined {
  return usables.filter((u) => u.kind === kind).sort((a, b) => Number(inReach(at, b)) - Number(inReach(at, a)) || distance(a, at) - distance(b, at))[0];
}
