export type Segment = { readonly text: string } | { readonly mention: string };

// Same rule as Kenneymini::Mentions::PATTERN.
const MENTION = /(?<![\w@])@([A-Za-z0-9_-]{2,20})/g;

/**
 * Splits a message body into plain text and @mentions (rendered as text, never
 * HTML). Only names in `known` (the server-recorded mentions, lowercase) count
 * as mentions; other @words stay plain text. Without `known`, every @name counts.
 */
export function segments(body: string, known?: readonly string[]): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const match of body.matchAll(MENTION)) {
    if (known && !known.includes(match[1].toLowerCase())) continue;
    if (match.index > last) out.push({ text: body.slice(last, match.index) });
    out.push({ mention: match[1] });
    last = match.index + match[0].length;
  }
  if (last < body.length) out.push({ text: body.slice(last) });
  return out;
}
