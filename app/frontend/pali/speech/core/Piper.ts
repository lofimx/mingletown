/**
 * Phonemes → Piper (VITS) input ids, as piper-phonemize does it: "^", then
 * each phoneme followed by the pad "_", then "$". Piper voices map single
 * code points (espeak's IPA), so phonemes are decomposed first (ã → a + ◌̃).
 */
export type PhonemeIdMap = Record<string, number[]>;

export interface PiperIds {
  ids: number[];
  dropped: string[];
}

export function piperIds(phonemes: string, map: PhonemeIdMap): PiperIds {
  const pad = map["_"] ?? [];
  const ids = [...(map["^"] ?? []), ...pad];
  const dropped = new Set<string>();
  for (const ch of phonemes.normalize("NFD")) {
    const id = map[ch];
    if (id) ids.push(...id, ...pad);
    else dropped.add(ch);
  }
  ids.push(...(map["$"] ?? []));
  return { ids, dropped: [...dropped] };
}
