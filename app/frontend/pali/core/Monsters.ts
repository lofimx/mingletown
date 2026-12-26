import { advance, facingFor } from "../../framework/grid/Movement";
import type { Vec2 } from "../../framework/grid/types";
import { parseBreath, type BreathSpec } from "./Breath";
import type { Walkability } from "../../framework/grid/Walkability";

/** How far from its home cell a monster follows you (Pali::Monster::LEASH). */
export const LEASH = 5;
const TOUCH = 0.95; // cells: near enough to begin a blow
const LANDS = 1.25; // still this near when the blow falls: it lands
const WINDUP = 0.9; // seconds between raising an arm and the blow: time to step back
const REST = 1.8; // seconds between blows
const DAZED = 1.0; // seconds it stands still after being hit

/** A monster on this map (Pali::Map#player_map_data's monsters): its kind, and its home cell. */
export interface MonsterSpec {
  readonly x: number;
  readonly z: number;
  readonly id: string;
  readonly name: string;
  readonly words: Readonly<Record<string, string>>;
  readonly model: string;
  readonly hearts: number;
  readonly speed: number;
  readonly sight: number;
  readonly exit: string;
  /** How far its body reaches, in cells. */
  readonly size: number;
  /** It can only be won over, with the right words, on its last heart. */
  readonly boss: boolean;
  /** Fire (core/Breath). */
  readonly breath: BreathSpec | null;
}

export function parseMonsters(json: unknown): MonsterSpec[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((m) => {
    const r = (m ?? {}) as Record<string, unknown>;
    if (!Number.isInteger(r.x) || !Number.isInteger(r.z) || typeof r.name !== "string" || typeof r.model !== "string") return [];
    return [{
      x: r.x as number, z: r.z as number, id: String(r.id), name: r.name, model: r.model, words: (r.words ?? {}) as Record<string, string>,
      hearts: Number(r.hearts) || 1, speed: Number(r.speed) || 1, sight: Number(r.sight) || 3, exit: typeof r.exit === "string" ? r.exit : "",
      size: Number(r.size) || 0, boss: r.boss === true, breath: parseBreath(r.breath),
    }];
  });
}

type Mode = "home" | "chase" | "windup" | "rest";

/**
 * One monster as you meet it: it waits at home, comes for you when you're
 * near, raises an arm, and strikes if you're still there; it gives up when
 * you've gone too far from its home. Immutable; the server decides what
 * hits it (Pali::DreamActions).
 */
export class Monster {
  private constructor(
    readonly spec: MonsterSpec,
    readonly position: Vec2,
    readonly facing: number,
    readonly mode: Mode,
    /** Seconds left of a windup or a rest. */
    private readonly left: number,
  ) {}

  static at(spec: MonsterSpec): Monster {
    return new Monster(spec, { x: spec.x, z: spec.z }, 0, "home", 0);
  }

  get after(): boolean {
    return this.mode !== "home";
  }

  /** It was hit: its blow is spoiled, and it stands dazed a moment. */
  dazed(): Monster {
    return new Monster(this.spec, this.position, this.facing, "rest", DAZED);
  }

  /** +dt+ seconds on, with you at +you+. +struck+: its blow landed. */
  step(you: Vec2, dt: number, walk: Walkability): { monster: Monster; struck: boolean } {
    const { spec } = this;
    const near = distance(this.position, you);
    const seen = distance(spec, you) <= LEASH && near <= (this.after ? spec.sight + 1.5 : spec.sight);
    if (!seen) return { monster: this.home(dt, walk), struck: false };

    const facing = facingFor({ x: you.x - this.position.x, z: you.z - this.position.z });
    const left = this.left - dt;
    if (this.mode === "windup") {
      if (left > 0) return this.now("windup", facing, left);
      return { monster: new Monster(spec, this.position, facing, "rest", REST), struck: near <= LANDS + spec.size };
    }
    if (this.mode === "rest" && left > 0) return this.now("rest", facing, left);
    if (near <= TOUCH + spec.size) return this.now("windup", facing, WINDUP);
    const position = advance(this.position, { x: you.x - this.position.x, z: you.z - this.position.z }, dt, walk, spec.speed);
    return { monster: new Monster(spec, position, facing, "chase", 0), struck: false };
  }

  private now(mode: Mode, facing: number, left: number): { monster: Monster; struck: boolean } {
    return { monster: new Monster(this.spec, this.position, facing, mode, left), struck: false };
  }

  private home(dt: number, walk: Walkability): Monster {
    const way = { x: this.spec.x - this.position.x, z: this.spec.z - this.position.z };
    const far = Math.hypot(way.x, way.z);
    if (far < 0.05) return this.mode === "home" ? this : new Monster(this.spec, this.position, this.facing, "home", 0);
    const position = advance(this.position, way, Math.min(dt, far / this.spec.speed), walk, this.spec.speed);
    return new Monster(this.spec, position, facingFor(way), "home", 0);
  }
}

export const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);

/** What a blow at a monster came to (the channel's fought). */
export interface Fought {
  readonly x: number;
  readonly z: number;
  readonly hit: boolean;
  readonly hearts: number;
  readonly beaten: boolean;
  readonly coins: number;
  readonly magicOnly: boolean;
  /** Worn down: only the right words will do now. */
  readonly lastHeart: boolean;
  /** A friend, for good. */
  readonly befriended: boolean;
  /** What it guarded, open now. */
  readonly opened: readonly Vec2[];
}

export function parseFought(json: unknown): Fought | null {
  const f = (json ?? {}) as Record<string, unknown>;
  if (!Number.isInteger(f.x) || !Number.isInteger(f.z)) return null;
  return { x: f.x as number, z: f.z as number, hit: f.hit === true, hearts: Number(f.hearts) || 0, beaten: f.beaten === true, coins: Number(f.coins) || 0, magicOnly: f.magic_only === true,
    lastHeart: f.last_heart === true, befriended: f.befriended === true,
    opened: Array.isArray(f.opened) ? (f.opened as Vec2[]).filter((c) => Number.isInteger(c?.x) && Number.isInteger(c?.z)) : [],
  };
}

export function foughtWords(f: Fought, spec: Pick<MonsterSpec, "name" | "hearts" | "exit">): string {
  const open = f.opened.length > 0 ? " Behind it, a lock clicks: the way is open." : "";
  if (f.befriended) return spec.exit;
  if (f.beaten) return `${spec.exit}${f.coins > 0 ? ` You find ${coinWords(f.coins)}.` : ""}${open}`;
  if (f.lastHeart) return `The ${spec.name} is worn out: one heart left, and no blow will take it. Say the words that make peace!`;
  if (f.hit) return `You hit the ${spec.name}. ${f.hearts} of ${spec.hearts} hearts left.`;
  return f.magicOnly ? `It goes straight through the ${spec.name}! Try magic.` : `You missed the ${spec.name}.`;
}

export const coinWords = (n: number): string => (n === 1 ? "a gold coin" : `${n} gold coins`);
