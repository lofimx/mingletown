import json
import unittest
from pathlib import Path

from pali_asr import text

HERE = Path(__file__).resolve().parent
# The app's own fixture in the repository; the image copies it beside the tests.
FIXTURE = next(p for p in [HERE / "script_pairs.json", *(p / "test/fixtures/files/pali/script_pairs.json" for p in HERE.parents)] if p.exists())
PAIRS = json.loads(FIXTURE.read_text(encoding="utf-8"))


class TextTest(unittest.TestCase):
    """The port reads text exactly as the app does: the shared pairs, both ways."""

    def test_pairs_round_trip(self):
        for code, pairs in PAIRS["pairs"].items():
            for latin, deva in pairs:
                with self.subTest(code=code, latin=latin):
                    self.assertEqual(text.to_devanagari(latin, code), deva)
                    self.assertEqual(text.to_latin(deva, code), latin)

    def test_input_cases(self):
        for key in ("velthuis", "normalise"):
            for code, cases in PAIRS.get(key, {}).items():
                for typed, canonical in cases:
                    with self.subTest(key=key, code=code, typed=typed):
                        self.assertEqual(text.normalise(typed, code), canonical)

    def test_devanagari_from_a_recogniser_reads_as_latin(self):
        self.assertEqual(text.normalise("बुद्धं सरणं गच्छामि", "pi"), "buddhaṃ saraṇaṃ gacchāmi")
        self.assertEqual(text.normalise("नमस्ते", "hi"), "namaste")


if __name__ == "__main__":
    unittest.main()
