"""The context step, offline: what the game knows (the learner's words, the
NPC's line, the catalogue) used to tidy what a recogniser heard.

The world's clean-up only changes the script (phase 7), so "zero-shot plus
context" here is the cheapest step that could still help, with no network:
each heard word that is close to a context word (edit distance at most a
third of its length, and only if one word is clearly closest) becomes that
word. It never invents words: a word far from every context word stays.
"""
from __future__ import annotations

from .metrics import canonical, distance


def snap(heard: str, vocabulary: set[str], code: str) -> str:
    out = []
    for word in canonical(heard, code).split():
        if word in vocabulary or not vocabulary:
            out.append(word)
            continue
        scored = sorted((distance(list(word), list(v)), v) for v in vocabulary)
        best, choice = scored[0]
        runner_up = scored[1][0] if len(scored) > 1 else None
        clear = runner_up is None or runner_up > best
        out.append(choice if clear and best <= max(1, len(word) // 3) else word)
    return " ".join(out)


def vocabulary(texts: list[str], code: str) -> set[str]:
    return {w for t in texts for w in canonical(t, code).split()}


def intended(snapped: str, meant: str, code: str) -> bool:
    """Intent accuracy: after the context step, is it what the learner meant to say?"""
    return canonical(snapped, code) == canonical(meant, code)
