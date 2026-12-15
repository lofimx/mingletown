/** The "@partial" being typed at the caret, if any. */
export interface MentionQuery {
  readonly start: number; // index of "@"
  readonly query: string; // text after "@" up to the caret
}

const NAME_CHARS = /[A-Za-z0-9_-]/;

export function mentionAt(text: string, caret: number): MentionQuery | null {
  let i = caret;
  while (i > 0 && NAME_CHARS.test(text[i - 1])) i--;
  if (i === 0 || text[i - 1] !== "@") return null;
  const at = i - 1;
  if (at > 0 && /[\w@]/.test(text[at - 1])) return null; // part of an email or "@@"
  const query = text.slice(i, caret);
  return query.length <= 20 ? { start: at, query } : null;
}

/** Replaces the "@partial" with "@name " and returns the new text and caret. */
export function completeMention(text: string, caret: number, name: string): { text: string; caret: number } {
  const q = mentionAt(text, caret);
  if (!q) return { text, caret };
  const before = text.slice(0, q.start);
  const after = text.slice(caret).replace(/^[A-Za-z0-9_-]*/, "");
  const insert = `@${name} `;
  return { text: before + insert + after.replace(/^ /, ""), caret: before.length + insert.length };
}
