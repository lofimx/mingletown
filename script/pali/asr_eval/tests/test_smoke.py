import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]


class SmokeTest(unittest.TestCase):
    """run_all.sh end to end with made-up clips and stand-in models: every stage, the markers, the report."""

    def test_the_whole_run_on_cpu(self):
        with tempfile.TemporaryDirectory() as out:
            env = {**os.environ, "SMOKE": "1", "DEVICE": "cpu", "OUT": out}
            done = subprocess.run([str(HERE / "run_all.sh")], env=env, capture_output=True, text=True, timeout=300)
            self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
            self.assertEqual(sorted(p.name for p in (Path(out) / "markers").iterdir()), ["bench_cpu", "finetune", "prepare", "report", "zero_shot"])
            report = json.loads((Path(out) / "report.json").read_text(encoding="utf-8"))
            self.assertEqual([v["lang"] for v in report["verdicts"]], ["hi", "sa", "pi"])
            self.assertTrue(all(v["winner"] for v in report["verdicts"]))
            self.assertIn("## Pali", (Path(out) / "report.md").read_text(encoding="utf-8"))
            again = subprocess.run([str(HERE / "run_all.sh")], env=env, capture_output=True, text=True, timeout=60)
            self.assertIn("zero_shot: done before, skipped", again.stdout)


if __name__ == "__main__":
    unittest.main()
