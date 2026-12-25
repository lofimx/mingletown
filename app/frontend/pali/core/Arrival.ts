import { listOf } from "../../framework/ui/lists";

/** What screen readers hear on arriving: the place, its era (as the HUD shows them), and who's here. */
export function arrival(place: string, period: string, others: readonly string[]): string {
  const when = /\btoday$/.test(period) ? period : `in ${period}`;
  return others.length ? `You're in ${place}, ${when}, with ${listOf(others)}.` : `You're in ${place}, ${when}. Nobody else is here yet.`;
}
