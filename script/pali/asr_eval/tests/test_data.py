import json
import tarfile
import tempfile
import unittest
from pathlib import Path

from pali_asr import data


class DataTest(unittest.TestCase):
    def export(self, root: Path) -> Path:
        folder = root / "pali-speech"
        rows = [
            {"audio_filepath": "audio/pi/1.wav", "duration": 1.0, "text": "नमो तस", "lang": "pi", "text_latin": "namo tasa",
             "speaker": "Ada", "fluency": "learner", "meant_latin": "namo tassa"},
            {"audio_filepath": "audio/hi/2.wav", "duration": 2.0, "text": "नमस्ते", "lang": "hi", "text_latin": "namaste", "speaker": "Ravi", "fluency": "fluent"},
        ]
        for row in rows:
            data.silent_wav(folder / row["audio_filepath"], row["duration"])
        (folder / "manifest.jsonl").write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
        archive = root / "export.tar.gz"
        with tarfile.open(archive, "w:gz") as tar:
            tar.add(folder, arcname="pali-speech")
        return archive

    def test_the_lab_export_is_read_from_its_archive_all_test(self):
        with tempfile.TemporaryDirectory() as tmp:
            clips = data.lab_export(self.export(Path(tmp)), Path(tmp) / "unpacked")
            self.assertEqual([(c.lang, c.text_latin, c.meant, c.fluency) for c in clips],
                             [("pi", "namo tasa", "namo tassa", "learner"), ("hi", "namaste", "namaste", "fluent")])
            self.assertTrue(Path(clips[0].audio_filepath).exists())
            self.assertEqual(clips[0].text, "नमो तस")
            self.assertEqual({k: len(v) for k, v in data.split(clips).items()}, {"train": 0, "dev": 0, "test": 2})

    def test_public_clips_split_by_speaker_and_budgets_are_fixed(self):
        clips = [data.Clip(f"/a/{i}.wav", 600.0, "hi", "namaste", speaker=f"s{i % 25}", source="fleurs") for i in range(100)]
        splits = data.split(clips)
        for name in data.SPLITS:
            others = {c.speaker for other in data.SPLITS if other != name for c in splits[other]}
            self.assertFalse({c.speaker for c in splits[name]} & others, name)
        train = splits["train"]
        self.assertEqual(len(data.budget(train, 1)), 6)
        self.assertEqual(data.budget(train, 1), data.budget(list(reversed(train)), 1))
        self.assertEqual(len(data.budget(train, 1000)), len(train))

    def test_manifests_round_trip_with_devanagari_text(self):
        with tempfile.TemporaryDirectory() as tmp:
            clip = data.Clip("/a.wav", 1.0, "sa", "saṅgha", "x")
            data.write_manifest(Path(tmp) / "sa_test.jsonl", [clip])
            row = json.loads((Path(tmp) / "sa_test.jsonl").read_text(encoding="utf-8"))
            self.assertEqual(row["text"], "सङ्घ")
            self.assertEqual(data.read_manifest(Path(tmp) / "sa_test.jsonl"), [clip])


if __name__ == "__main__":
    unittest.main()
