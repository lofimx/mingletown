/** How fast the train goes. */
export type Speed = "slow" | "normal" | "fast";
const SPEEDS: readonly string[] = ["slow", "normal", "fast"];
/** What the train gives: one of each a trip. */
export type Gift = "meal" | "snack" | "merveille";
export type Toggle = "reclined" | "slow" | "fast" | "asleep";

export type SpeedTable = Readonly<Record<Speed, number>>;

/** How a ride is, as the server keeps it (Pali::Ride#as_wire). */
interface State {
  /** How far along: 0 at the station, 1 at the other. */
  readonly progress: number;
  readonly speed: Speed;
  readonly reclined: boolean;
  readonly asleep: boolean;
  readonly meal: boolean;
  readonly snack: boolean;
  readonly merveille: boolean;
}

/** How lively what moves by itself is at each speed (what stands still is passed at the train's own). */
const LIVELY: SpeedTable = { slow: 0.6, normal: 1, fast: 3 };
export const HALFWAY = 0.5;

/** A trip on the underground rollercoaster, and what the buttons do to it. A value. */
export class Journey {
  private constructor(private readonly state: State, private readonly seconds: SpeedTable) {}

  /** From the server's answer; +seconds+: a whole trip, at each speed. */
  static parse(json: unknown, seconds: SpeedTable): Journey {
    const s = (typeof json === "object" && json !== null ? json : {}) as Record<string, unknown>;
    const progress = Number(s.progress);
    return new Journey({
      progress: Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0,
      speed: SPEEDS.includes(String(s.speed)) ? (s.speed as Speed) : "normal",
      reclined: s.reclined === true, asleep: s.asleep === true, meal: s.meal === true, snack: s.snack === true, merveille: s.merveille === true,
    }, seconds);
  }

  get progress(): number { return this.state.progress; }
  get speed(): Speed { return this.state.speed; }
  get reclined(): boolean { return this.state.reclined; }
  get asleep(): boolean { return this.state.asleep; }
  get arrived(): boolean { return this.state.progress >= 1; }
  get halfway(): boolean { return this.state.progress >= HALFWAY; }
  get lively(): number { return LIVELY[this.state.speed]; }

  has(gift: Gift): boolean { return this.state[gift]; }

  /** +dt+ seconds later. */
  after(dt: number): Journey {
    return this.with({ progress: Math.min(1, this.state.progress + dt / this.seconds[this.state.speed]) });
  }

  /** At +progress+ (a view of it, or a timelapse). */
  at(progress: number): Journey {
    return this.with({ progress });
  }

  /** A toggle pressed. Slow and fast turn each other off; again, and it's the usual speed. */
  press(toggle: Toggle): Journey {
    if (toggle === "reclined" || toggle === "asleep") return this.with({ [toggle]: !this.state[toggle] });
    return this.with({ speed: this.state.speed === toggle ? "normal" : toggle });
  }

  isOn(toggle: Toggle): boolean {
    return toggle === "reclined" || toggle === "asleep" ? this.state[toggle] : this.state.speed === toggle;
  }

  /** What's been given, by the server's word; how far and how you ride stay as they are here. */
  given(json: unknown): Journey {
    const { meal, snack, merveille } = Journey.parse(json, this.seconds).state;
    return this.with({ meal, snack, merveille });
  }

  /** Why +gift+ can't be had now: it's too early, or it has been. */
  refusal(gift: Gift): "early" | "had" | null {
    if (this.has(gift)) return "had";
    return gift === "merveille" && !this.halfway ? "early" : null;
  }

  /** What the server is told. */
  report(): { progress: number; speed: Speed; reclined: boolean; asleep: boolean } {
    const { progress, speed, reclined, asleep } = this.state;
    return { progress, speed, reclined, asleep };
  }

  private with(change: Partial<State>): Journey {
    return new Journey({ ...this.state, ...change }, this.seconds);
  }
}
