"""Writes test/fixtures/files/pali/kana_phonemes.json: how misaki's Japanese
front end (Cutlet, what Kitten TTS 2 Mini and Kokoro were trained on) says
each word of some lines, for app/frontend/pali/core/KanaPhonemes.ts to match.

Development only; needs misaki 0.9.4 with fugashi, unidic-lite, jaconv and
mojimoji (Python 3.13):

    pip install "misaki[ja]==0.9.4" unidic-lite
    python script/pali/kana_phonemes_fixture.py
"""

import json
import pathlib

import jaconv
from misaki.cutlet import Cutlet, Word

OUT = pathlib.Path(__file__).resolve().parents[2] / "test/fixtures/files/pali/kana_phonemes.json"

# Lines as an NPC's reply has them: (text, reading, grammar) for each word.
# (UniDic misreads 私 as watakushi and お母さん as ohahasan here, so they're in kana.)
LINES = [
    [("こんにちは", "こんにちは", "interj."), ("。", None, None), ("わたし", "わたし", "pron."), ("は", "は", "particle"), ("ゆき", "ゆき", "name"), ("です", "です", "copula, polite"), ("。", None, None)],
    [("はじめまして", "はじめまして", "interj."), ("、", None, None), ("佐藤", "さとう", "name"), ("です", "です", "copula, polite"), ("。", None, None)],
    [("学校", "がっこう", "noun"), ("は", "は", "particle"), ("どこ", "どこ", "pron."), ("です", "です", "copula, polite"), ("か", "か", "particle"), ("？", None, None)],
    [("おにぎり", "おにぎり", "noun"), ("を", "を", "particle"), ("二つ", "ふたつ", "counter"), ("ください", "ください", "verb, polite imperative"), ("。", None, None)],
    [("コンビニ", "コンビニ", "noun"), ("へ", "へ", "particle"), ("行きます", "いきます", "verb, polite present"), ("。", None, None)],
    [("ありがとう", "ありがとう", "interj."), ("ございます", "ございます", "verb, polite present"), ("！", None, None)],
    [("東京", "とうきょう", "name"), ("に", "に", "particle"), ("住んで", "すんで", "verb, te-form"), ("います", "います", "verb, polite present"), ("。", None, None)],
    [("ちょっと", "ちょっと", "adv."), ("待って", "まって", "verb, te-form"), ("ください", "ください", "verb, polite imperative"), ("。", None, None)],
    [("お茶", "おちゃ", "noun"), ("を", "を", "particle"), ("飲みます", "のみます", "verb, polite present"), ("。", None, None)],
    [("今日", "きょう", "noun"), ("は", "は", "particle"), ("天気", "てんき", "noun"), ("が", "が", "particle"), ("いい", "いい", "i-adj."), ("です", "です", "copula, polite"), ("ね", "ね", "particle"), ("。", None, None)],
    [("スリッパ", "スリッパ", "noun"), ("を", "を", "particle"), ("どうぞ", "どうぞ", "adv."), ("。", None, None)],
    [("そう", "そう", "adv."), ("思う", "おもう", "verb, plain present"), ("。", None, None)],
    [("先生", "せんせい", "noun"), ("は", "は", "particle"), ("元気", "げんき", "na-adj."), ("です", "です", "copula, polite"), ("。", None, None)],
    [("新幹線", "しんかんせん", "noun"), ("で", "で", "particle"), ("行きました", "いきました", "verb, polite past"), ("。", None, None)],
    [("おかあさん", "おかあさん", "noun"), ("と", "と", "particle"), ("おとうさん", "おとうさん", "noun"), ("。", None, None)],
    [("雑誌", "ざっし", "noun"), ("を", "を", "particle"), ("読む", "よむ", "verb, plain present"), ("。", None, None)],
    [("大きい", "おおきい", "i-adj."), ("柿", "かき", "noun"), ("ですね", "ですね", "copula, polite"), ("。", None, None)],
    [("「", None, None), ("ようこそ", "ようこそ", "interj."), ("」", None, None)],
    [("牛乳", "ぎゅうにゅう", "noun"), ("と", "と", "particle"), ("コーヒー", "コーヒー", "noun"), ("と", "と", "particle"), ("パーティー", "パーティー", "noun"), ("。", None, None)],
]


def said(words, text):
    """UniDic's pronunciation of +text+, one of the line's words, joined from the tagger's smaller ones."""
    out, seen = "", ""
    while seen != text:
        w = words.pop(0)
        seen += w.surface
        assert text.startswith(seen), (text, seen)
        out += jaconv.kata2hira(w.feature.pron or w.feature.kana or w.surface)
    return out


def main():
    cutlet = Cutlet()
    lines = []
    for line in LINES:
        words = list(cutlet.tagger("".join(text for text, _, _ in line)))
        tokens = []
        for text, reading, grammar in line:
            pron = said(words, text)
            token = {"text": text}
            if reading:
                token |= {"reading": reading, "grammar": grammar}
                token["phonemes"] = cutlet._romaji_tokens([Word(text, pron, 6)])[0].surface
            tokens.append(token)
        lines.append({"tokens": tokens, "misaki": cutlet("".join(t["text"] for t in tokens))[0]})
    about = "Made by script/pali/kana_phonemes_fixture.py from misaki 0.9.4: each word's phonemes, and misaki's own for the whole line (its spaces follow its own word splits)."
    OUT.write_text(json.dumps({"_about": about, "lines": lines}, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main()
