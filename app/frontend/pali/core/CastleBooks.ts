/** The castle library's books (Pali::Books), as the shelf sends them. */
export interface SceneThing {
  readonly model: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly scale: number;
  readonly turn: number;
}

export interface BookPage {
  readonly text: string;
  readonly english: string;
  readonly scene: readonly SceneThing[];
}

export interface CastleBook {
  readonly id: string;
  readonly title: string;
  readonly author: string;
  readonly colour: string;
  /** The page to go on from. */
  readonly at: number;
  /** Read to the end before: its pages turn by themselves now. */
  readonly owned: boolean;
  readonly pages: readonly BookPage[];
}

const list = (json: unknown): Record<string, unknown>[] => (Array.isArray(json) ? json.filter((e) => typeof e === "object" && e !== null) : []);
const number = (json: unknown, or: number): number => (typeof json === "number" && Number.isFinite(json) ? json : or);

export function parseBooks(json: unknown): CastleBook[] {
  return list(json).map((b) => ({
    id: String(b.id), title: String(b.title), author: String(b.author), colour: String(b.colour), at: number(b.at, 0), owned: b.owned === true,
    pages: list(b.pages).map((p) => ({
      text: String(p.text), english: String(p.english),
      scene: list(p.scene).map((s) => ({ model: String(s.model), x: number(s.x, 0), y: number(s.y, 0), z: number(s.z, 0), scale: number(s.scale, 1), turn: number(s.turn, 0) })),
    })),
  })).filter((b) => b.pages.length > 0);
}

export const TRIES = 2; // then you may go on anyway

/** Reading a book: the page you're on, and how often you've tried it. Immutable. */
export class Reading {
  private constructor(readonly book: CastleBook, readonly at: number, readonly tries: number, readonly read: boolean) {}

  static of(book: CastleBook): Reading {
    return new Reading(book, Math.min(book.at, book.pages.length - 1), 0, book.owned);
  }

  get page(): BookPage {
    return this.book.pages[this.at];
  }

  get last(): boolean {
    return this.at === this.book.pages.length - 1;
  }

  /** You may go on without its being heard: you've read this page before, or you've tried enough. */
  get mayGoOn(): boolean {
    return this.read || this.tries >= TRIES;
  }

  missed(): Reading {
    return new Reading(this.book, this.at, this.tries + 1, this.read);
  }

  heard(): Reading {
    return new Reading(this.book, this.at, this.tries, true);
  }

  turned(by: number): Reading {
    const at = Math.min(this.book.pages.length - 1, Math.max(0, this.at + by));
    return new Reading(this.book, at, 0, this.book.owned || at < Math.max(this.at, this.book.at));
  }
}
