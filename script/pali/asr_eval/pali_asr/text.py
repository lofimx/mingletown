"""Pali, Sanskrit and Hindi in Latin letters or Devanagari: a port of the
app's Script (app/frontend/pali/core/Script.ts, Pali::Script), reading the
same letter tables (app/frontend/pali/core/scripts.json) and tested against
the same pairs (test/fixtures/files/pali/script_pairs.json), so the eval
scores text exactly as the game and the lab do.

The canonical form is Latin: IAST for Pali and Sanskrit, ISO 15919 for
Hindi (written letters, inherent a included).
"""
from __future__ import annotations

import json
import os
import unicodedata
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).resolve().parent
# In the repository the tables are the app's own; the Docker image copies them beside the package.
TABLES = [Path(os.environ["PALI_SCRIPTS"])] if os.environ.get("PALI_SCRIPTS") else [
    HERE / "scripts.json",
    *(p / "app/frontend/pali/core/scripts.json" for p in HERE.parents),
]
LANGUAGES = ("pi", "sa", "hi")
VIRAMA = "\u094d"
NUKTA = "\u093c"
DIGITS = "०१२३४५६७८९"
HIATUS = {"ï": "i", "ü": "u"}


def is_devanagari(text: str) -> bool:
    return any("\u0900" <= c <= "\u097f" for c in text)


@dataclass(frozen=True)
class Letters:
    vowels: dict[str, tuple[str, str]]
    consonants: dict[str, str]
    marks: dict[str, str]
    keys: tuple[str, ...]
    from_independent: dict[str, str]
    from_sign: dict[str, str]
    from_consonant: dict[str, str]
    from_mark: dict[str, str]


@lru_cache(maxsize=1)
def tables() -> dict:
    for path in TABLES:
        if path.exists():
            return json.loads(path.read_text(encoding="utf-8"))
    raise FileNotFoundError(f"scripts.json not found (looked in {', '.join(map(str, TABLES))}; or set PALI_SCRIPTS)")


@lru_cache(maxsize=None)
def letters(code: str) -> Letters:
    t = tables()[code]
    punctuation = dict(tables()["punctuation"])
    vowels = {latin: (independent, sign) for latin, independent, sign in t["vowels"]}
    consonants = dict(t["consonants"])
    marks = dict(t["marks"])
    keys = tuple(sorted([*vowels, *consonants, *marks, *punctuation], key=len, reverse=True))
    return Letters(
        vowels, consonants, marks, keys,
        from_independent={independent: latin for latin, independent, _ in t["vowels"]},
        from_sign={sign: latin for latin, _, sign in t["vowels"] if sign},
        from_consonant={deva: latin for latin, deva in t["consonants"]},
        from_mark={deva: latin for latin, deva in t["marks"]},
    )


def segments(latin: str, code: str) -> list[tuple[str, str]]:
    """Latin text as (kind, letter) pairs: consonant, vowel, mark or other."""
    l = letters(code)
    text = unicodedata.normalize("NFC", latin).lower()
    out: list[tuple[str, str]] = []
    i = 0
    while i < len(text):
        if text[i] in HIATUS:
            out.append(("vowel", HIATUS[text[i]]))
            i += 1
            continue
        key = next((k for k in l.keys if text.startswith(k, i)), None)
        if key is None:
            out.append(("other", text[i]))
            i += 1
            continue
        kind = "consonant" if key in l.consonants else "vowel" if key in l.vowels else "mark" if key in l.marks else "other"
        out.append((kind, key))
        i += len(key)
    return out


def to_devanagari(latin: str, code: str) -> str:
    l = letters(code)
    punctuation = dict(tables()["punctuation"])
    out = ""
    pending = False
    for kind, s in segments(latin, code):
        if kind == "vowel":
            independent, sign = l.vowels[s]
            out += sign if pending else independent
            pending = False
            continue
        if pending:
            out += VIRAMA
        pending = kind == "consonant"
        if kind == "consonant":
            out += l.consonants[s]
        elif kind == "mark":
            out += l.marks[s]
        else:
            out += punctuation.get(s, s)
    return out + VIRAMA if pending else out


def to_latin(devanagari: str, code: str) -> str:
    l = letters(code)
    from_punctuation = {deva: latin for latin, deva in tables()["punctuation"]}
    chars = list(unicodedata.normalize("NFC", devanagari))
    out = ""
    i = 0
    while i < len(chars):
        c = chars[i]
        # A nukta letter the language doesn't have is read as its plain letter.
        if i + 1 < len(chars) and chars[i + 1] == NUKTA and (c + NUKTA) in l.from_consonant:
            i += 1
            c += NUKTA
        if c in l.from_consonant:
            out += l.from_consonant[c]
            nxt = chars[i + 1] if i + 1 < len(chars) else None
            if nxt == VIRAMA:
                i += 1
            elif nxt is not None and nxt in l.from_sign:
                i += 1
                out += l.from_sign[nxt]
            else:
                out += "a"
            i += 1
            continue
        if c in l.from_independent:
            independent = l.from_independent[c]
            apart = out.endswith("a") and independent in ("i", "u")
            out += ("ï" if independent == "i" else "ü") if apart else independent
            i += 1
            continue
        digit = DIGITS.find(c)
        out += l.from_mark.get(c) or from_punctuation.get(c) or (str(digit) if digit >= 0 else c)
        i += 1
    return out


def normalise(typed: str, code: str) -> str:
    """Any text (IAST, Velthuis ASCII or Devanagari) as canonical Latin."""
    if is_devanagari(typed):
        return to_latin(typed, code)
    text = unicodedata.normalize("NFC", typed).lower()
    for ascii_, latin in tables()["velthuis"]:
        text = text.replace(ascii_, latin)
    text = text.replace("ṁ", "ṃ")
    return with_final_a(text) if code == "hi" else text


def with_final_a(text: str) -> str:
    segs = segments(text, "hi")
    out = []
    for i, (kind, s) in enumerate(segs):
        ends = i + 1 == len(segs) or segs[i + 1][0] == "other"
        out.append(s + "a" if kind == "consonant" and ends else s)
    return "".join(out)
