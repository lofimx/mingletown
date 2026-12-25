import unittest

from pali_asr import report


def row(run, lang, reference, heard, fluency="fluent", meant=None):
    return {"run": run, "lang": lang, "fluency": fluency, "reference": reference, "meant": meant or reference, "heard_latin": heard, "snapped": heard}


class ReportTest(unittest.TestCase):
    def runs(self):
        return [
            {"run": "big-zero", "model": "big", "licence": "MIT", "budget_hours": 0},
            {"run": "small-zero", "model": "small", "licence": "MIT", "budget_hours": 0},
            {"run": "small-sa-1h", "model": "small", "licence": "MIT", "budget_hours": 1, "train_lang": "sa"},
            {"run": "broken", "model": "x", "licence": "MIT", "error": "OOM"},
        ]

    def test_the_smallest_budget_that_reaches_usable_wins(self):
        results = {
            "big-zero": [row("big-zero", "hi", "namaste dosta", "namaste dost")],  # 1/13: usable for Hindi
            "small-zero": [row("small-zero", "hi", "namaste dosta", "namast"), row("small-zero", "pi", "namo tassa", "nam")],
            "small-sa-1h": [row("small-sa-1h", "pi", "namo tassa", "namo tasa")],  # 1/10 on Pali, by transfer
        }
        _, data = report.build(self.runs(), results, [], {})
        verdicts = {v["lang"]: v for v in data["verdicts"]}
        self.assertEqual(verdicts["hi"]["winner"], "big-zero")
        self.assertEqual(verdicts["pi"]["winner"], "small-sa-1h")
        self.assertIn("1 h of Sanskrit", verdicts["pi"]["why"])
        self.assertIsNone(verdicts["sa"]["winner"])
        self.assertIn("no fluent clips", verdicts["sa"]["why"])

    def test_ties_go_to_learner_speech_then_speed_and_nothing_usable_is_said(self):
        results = {
            "big-zero": [row("big-zero", "sa", "saṅgha", "saṅgha"), row("big-zero", "sa", "dhamma", "dama", "learner")],
            "small-zero": [row("small-zero", "sa", "saṅgha", "saṅgha"), row("small-zero", "sa", "dhamma", "dhamma", "learner", meant="dhammaṃ")],
        }
        markdown, data = report.build(self.runs()[:2], results, [{"model": "small", "lang": "sa", "rtf": 0.3}], {})
        sa = next(v for v in data["verdicts"] if v["lang"] == "sa")
        self.assertEqual(sa["winner"], "small-zero")
        self.assertIn("ahead of big-zero", sa["why"])
        small = next(s for s in data["scores"] if s["run"] == "small-zero")
        self.assertEqual(small["intent"], 0.0, "heard right, but not what they meant")
        self.assertIn("| small-zero | small |", markdown)

        _, data = report.build(self.runs()[:1], {"big-zero": [row("big-zero", "hi", "namaste", "xyz")]}, [], {})
        self.assertIn("none usable yet", data["verdicts"][0]["why"])

    def test_failed_runs_are_listed_not_scored(self):
        markdown, data = report.build(self.runs(), {}, [], {})
        self.assertIn("- broken: OOM", markdown)
        self.assertFalse([s for s in data["scores"] if s["run"] == "broken"])


if __name__ == "__main__":
    unittest.main()
