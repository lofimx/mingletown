import unittest

from pali_asr import context, metrics


class MetricsTest(unittest.TestCase):
    def test_cer_matches_the_lab(self):
        self.assertEqual(metrics.cer("buddhaṃ saraṇaṃ gacchāmi.", "buddhaṃ saraṇaṃ gacchāmi", "pi").rate, 0)
        self.assertEqual(metrics.cer("namo", "बुद्धं", "pi").length, 4)
        self.assertEqual(metrics.cer("namo tassa", "नमो तस्स", "pi").errors, 0, "Devanagari is read as Latin first")
        self.assertAlmostEqual(metrics.cer("dhamma", "dama", "pi").rate, 2 / 6)

    def test_wer_and_rates_add_up(self):
        total = metrics.wer("evaṃ me sutaṃ", "evaṃ me sutta", "pi") + metrics.wer("namo", "namo", "pi")
        self.assertEqual((total.errors, total.length), (1, 4))

    def test_sandhi_wer_forgives_fusing_and_nasals(self):
        self.assertEqual(metrics.wer("evaṃ me sutaṃ", "evamme sutaṃ", "pi").errors, 2)
        self.assertEqual(metrics.sandhi_wer("evaṃ me sutaṃ", "evaṃme sutaṃ", "pi").errors, 0)
        self.assertEqual(metrics.sandhi_wer("saṅgha", "saṃgha", "sa").errors, 0)
        self.assertEqual(metrics.sandhi_wer("ekaṃ samayaṃ", "eka samaya", "pi").errors, 2, "dropped nasals are still errors")

    def test_the_context_step_snaps_near_words_and_leaves_the_rest(self):
        words = context.vocabulary(["namo tassa bhagavato", "dhamma"], "pi")
        self.assertEqual(context.snap("namo tasa bagavato", words, "pi"), "namo tassa bhagavato")
        self.assertEqual(context.snap("kukkura", words, "pi"), "kukkura")
        self.assertTrue(context.intended("namo tassa", "Namo tassa.", "pi"))


if __name__ == "__main__":
    unittest.main()
