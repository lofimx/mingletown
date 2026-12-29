import { parseOutcome, type QuestOutcome } from "./Items";

/** What the bookshops have to read (Pali::Library), sent with their map. */
export interface Passage {
  readonly id: string;
  readonly title: string;
  readonly author: string;
  readonly level: number;
  readonly text: string;
  readonly english: string;
  readonly tone: string;
}

export interface Story {
  readonly id: string;
  readonly title: string;
  readonly author: string;
  readonly pages: readonly { readonly french: string; readonly english: string }[];
  readonly question: string;
  readonly question_english: string;
}

export interface Library {
  readonly passages: readonly Passage[];
  readonly story: Story | null;
}

export function parseLibrary(json: unknown): Library {
  const l = (json ?? {}) as { passages?: Passage[]; story?: Story };
  return { passages: Array.isArray(l.passages) ? l.passages : [], story: l.story && Array.isArray(l.story.pages) ? l.story : null };
}

/** How a passage was read (RecitalsController). */
export interface Recited {
  /** Out of 100. */
  readonly accuracy: number;
  /** 1 to 5; null when it was typed. */
  readonly drama: number | null;
  readonly comment: string | null;
  readonly commentEnglish: string | null;
  readonly won: boolean;
  readonly quest: QuestOutcome | null;
}

export function parseRecited(json: unknown): Recited {
  const r = (json ?? {}) as Record<string, unknown>;
  return {
    accuracy: Number(r.accuracy) || 0, drama: typeof r.drama === "number" ? r.drama : null, comment: text(r.comment), commentEnglish: text(r.comment_english),
    won: r.won === true, quest: parseOutcome(r.quest),
  };
}

const DRAMA = ["", "flat as a pancake", "a little life", "lively", "a real performance", "the whole square is in tears"];

/** The crowd's verdict, in English. */
export function recitedWords({ accuracy, drama, won }: Recited): string {
  const scores = `Accuracy: ${accuracy}%.${drama ? ` Drama: ${drama} out of 5, ${DRAMA[drama]}.` : ""}`;
  if (won) return `${scores} The crowd loves it!`;
  if (drama === 1) return `${scores} Try again, and act it: loud, soft, slow, fast.`;
  return `${scores} Not quite: try again, and take your time over each word.`;
}

/** What went wrong, in words, for the server's short errors (and the browser's "microphone" and "offline"). */
export function shopTrouble(error: string): string {
  switch (error) {
    case "microphone": return "The microphone isn't available. You can type instead.";
    case "cancelled": return "";
    case "nothing": return "That was too short to hear. Try again.";
    case "away": return "You've wandered too far away. Come back and try again.";
    case "too_long": return "That was longer than a minute. Try again, a little faster.";
    case "tired": return "Everyone needs a rest. Try again later.";
    case "unavailable": return "Nobody's here to listen just now. Try again later.";
    case "empty": return "The page is still blank.";
    case "not_seen": return "The shop couldn't look at it just now. Try again in a moment: it's still here.";
    case "not_heard": return "Nobody could make that out. Try again.";
    default: return "Something went wrong. Try again in a moment.";
  }
}

/** One thing on the shop's wall (DrawingsController#index). */
export interface Hung {
  readonly id: number;
  readonly artist: string;
  readonly seen: string;
  readonly words: string | null;
  readonly image: string | null;
  readonly mine: boolean;
}

export function parseWall(json: unknown): { drawings: Hung[]; admin: boolean } {
  const w = (json ?? {}) as { drawings?: Hung[]; admin?: boolean };
  return { drawings: Array.isArray(w.drawings) ? w.drawings : [], admin: w.admin === true };
}

const text = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
