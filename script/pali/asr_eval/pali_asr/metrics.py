"""Error rates, as the lab measures them (app/frontend/pali/speech/core/Cer.ts):
both texts in canonical Latin (text.normalise), then NFC, lowercase, no
punctuation, single spaces.

- CER: character edits over the reference's characters (the headline:
  Sanskrit and Pali fuse words, so word counts mislead).
- WER: word edits over the reference's words.
- Sandhi-normalised WER: WER after evening out what sandhi and spelling
  vary without changing what was said: ṃ, ṅ, ñ, ṇ and m before a
  consonant all read as ṃ, and a hypothesis word that is two or more
  reference words run together (or the other way round) counts as those
  words.
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

from . import text as script


def comparable(s: str) -> str:
    s = unicodedata.normalize("NFC", s).lower()
    s = "".join(" " if unicodedata.category(c)[0] in "PS" or c in "।॥" else c for c in s)
    return re.sub(r"\s+", " ", s).strip()


def distance(a: list, b: list) -> int:
    previous = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        row = [i]
        for j in range(1, len(b) + 1):
            row.append(min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] != b[j - 1])))
        previous = row
    return previous[len(b)]


@dataclass(frozen=True)
class Rate:
    errors: int
    length: int

    @property
    def rate(self) -> float:
        return self.errors / self.length if self.length else 0.0

    def __add__(self, other: "Rate") -> "Rate":
        return Rate(self.errors + other.errors, self.length + other.length)


def canonical(s: str, code: str) -> str:
    return comparable(script.normalise(s, code))


def cer(reference: str, hypothesis: str, code: str) -> Rate:
    a, b = list(canonical(reference, code)), list(canonical(hypothesis, code))
    if not a:
        return Rate(len(b) and 1, 1 if b else 0)
    return Rate(distance(a, b), len(a))


def wer(reference: str, hypothesis: str, code: str) -> Rate:
    a, b = canonical(reference, code).split(), canonical(hypothesis, code).split()
    return Rate(distance(a, b), len(a))


NASAL = re.compile(r"[ṅñṇm](?=[kgcjṭḍtdpbṅñṇnm])|[ṅñṇnm]$")


def even_nasals(word: str) -> str:
    return NASAL.sub("ṃ", word)


def unfuse(reference: list[str], hypothesis: list[str]) -> list[str]:
    """Splits hypothesis words that are reference words run together, and joins runs that are one reference word split."""
    joined_ref = {}
    for i in range(len(reference)):
        for j in range(i + 2, min(len(reference), i + 4) + 1):
            joined_ref["".join(reference[i:j])] = reference[i:j]
    out: list[str] = []
    i = 0
    refs = set(reference)
    while i < len(hypothesis):
        word = hypothesis[i]
        if word in joined_ref:
            out.extend(joined_ref[word])
            i += 1
            continue
        for j in range(min(len(hypothesis), i + 4), i + 1, -1):
            run = "".join(hypothesis[i:j])
            if run in refs:
                out.append(run)
                i = j
                break
        else:
            out.append(word)
            i += 1
    return out


def sandhi_wer(reference: str, hypothesis: str, code: str) -> Rate:
    a = [even_nasals(w) for w in canonical(reference, code).split()]
    b = unfuse(a, [even_nasals(w) for w in canonical(hypothesis, code).split()])
    return Rate(distance(a, b), len(a))
