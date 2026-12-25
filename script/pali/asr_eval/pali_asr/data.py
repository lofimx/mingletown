"""The eval's data: clips, their manifests, splits by speaker and budgets.

A clip is one recording with what was actually said (canonical Latin and
Devanagari), the speaker, whether they're fluent or a learner, and what a
learner meant to say. Manifests are NeMo's JSON lines (audio_filepath,
duration, text, ...), text in Devanagari, which the Indic recognisers are
trained on.

Sources:
- the speech lab's export (a .tar.gz or its folder): every language, test
  only (it's the eval set, and the only Pali there is);
- FLEURS hi_in (CC BY 4.0, from Hugging Face): Hindi, fluent;
- any other openly licensed corpus as a NeMo manifest of its own (for
  IndicVoices, CC BY 4.0, gated; Vāksañcayaḥ for Sanskrit, licence to check
  before use): given on the command line with its language and licence.
Public clips are split by speaker, 80 / 10 / 10 (train / dev / test).
"""
from __future__ import annotations

import hashlib
import json
import tarfile
import wave
from dataclasses import asdict, dataclass, field
from pathlib import Path

from . import text as script

SPLITS = ("train", "dev", "test")


@dataclass(frozen=True)
class Clip:
    audio_filepath: str
    duration: float
    lang: str
    text_latin: str
    speaker: str
    fluency: str = "fluent"
    meant_latin: str = ""
    source: str = "lab"
    licence: str = ""

    @property
    def text(self) -> str:
        """What was said, in Devanagari."""
        return script.to_devanagari(self.text_latin, self.lang)

    @property
    def meant(self) -> str:
        return self.meant_latin or self.text_latin

    def manifest(self) -> dict:
        return {**asdict(self), "text": self.text}

    @classmethod
    def from_manifest(cls, row: dict) -> "Clip":
        names = cls.__dataclass_fields__
        return cls(**{k: row[k] for k in names if k in row})


def read_manifest(path: Path) -> list[Clip]:
    return [Clip.from_manifest(json.loads(line)) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def write_manifest(path: Path, clips: list[Clip]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps(c.manifest(), ensure_ascii=False) + "\n" for c in clips), encoding="utf-8")


def lab_export(source: Path, into: Path) -> list[Clip]:
    """The lab's export (Pali::Speech::Export), unpacked into +into+, as clips with absolute paths."""
    if source.is_file():
        with tarfile.open(source, "r:gz") as tar:
            tar.extractall(into, filter="data")
        root = into / "pali-speech"
    else:
        root = source
    clips = []
    for row in (json.loads(l) for l in (root / "manifest.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()):
        clips.append(Clip(
            audio_filepath=str((root / row["audio_filepath"]).resolve()), duration=float(row["duration"]), lang=row["lang"],
            text_latin=row.get("text_latin") or script.normalise(row["text"], row["lang"]), speaker=row.get("speaker", "anonymous"),
            fluency=row.get("fluency", "learner"), meant_latin=row.get("meant_latin", ""), source="lab", licence="speakers' consent (README.txt)",
        ))
    return clips


def corpus(manifest: Path, lang: str, licence: str, source: str) -> list[Clip]:
    """Another corpus as a NeMo manifest (text in Devanagari or Latin; speaker optional): fluent speech."""
    clips = []
    for row in (json.loads(l) for l in manifest.read_text(encoding="utf-8").splitlines() if l.strip()):
        path = Path(row["audio_filepath"])
        clips.append(Clip(
            audio_filepath=str(path if path.is_absolute() else (manifest.parent / path).resolve()), duration=float(row["duration"]), lang=lang,
            text_latin=script.normalise(row["text"], lang), speaker=str(row.get("speaker", row.get("speaker_id", path.parent.name))),
            fluency="fluent", source=source, licence=licence,
        ))
    return clips


def fleurs_hindi(into: Path, limit: int | None = None) -> list[Clip]:  # pragma: no cover - needs the network and datasets
    """FLEURS hi_in (CC BY 4.0) from Hugging Face, written as 16 kHz WAVs."""
    from datasets import Audio, load_dataset
    import soundfile

    clips = []
    for split in ("train", "validation", "test"):
        rows = load_dataset("google/fleurs", "hi_in", split=split).cast_column("audio", Audio(sampling_rate=16000))
        for i, row in enumerate(rows):
            if limit and i >= limit:
                break
            path = into / "fleurs" / split / f"{row['id']}_{i}.wav"
            path.parent.mkdir(parents=True, exist_ok=True)
            soundfile.write(path, row["audio"]["array"], 16000, subtype="PCM_16")
            clips.append(Clip(str(path), len(row["audio"]["array"]) / 16000, "hi", script.normalise(row["transcription"], "hi"),
                              speaker=f"fleurs-{row.get('gender', 'x')}-{row['id']}", source="fleurs", licence="CC BY 4.0"))
    return clips


def bucket(speaker: str) -> int:
    return int(hashlib.sha256(speaker.encode()).hexdigest(), 16) % 10


def split(clips: list[Clip]) -> dict[str, list[Clip]]:
    """By speaker, so no voice is in two splits: the lab's clips are all test; others 8 / 1 / 1."""
    out: dict[str, list[Clip]] = {s: [] for s in SPLITS}
    for c in clips:
        b = bucket(c.speaker)
        out["test" if c.source == "lab" or b == 9 else "dev" if b == 8 else "train"].append(c)
    return out


def hours(clips: list[Clip]) -> float:
    return sum(c.duration for c in clips) / 3600


def budget(train: list[Clip], limit_hours: float) -> list[Clip]:
    """The first +limit_hours+ of training clips, in a fixed order (or all there are)."""
    ordered = sorted(train, key=lambda c: hashlib.sha256(c.audio_filepath.encode()).hexdigest())
    out, total = [], 0.0
    for c in ordered:
        if total >= limit_hours * 3600:
            break
        out.append(c)
        total += c.duration
    return out


def silent_wav(path: Path, seconds: float) -> None:
    """A 16 kHz mono WAV of silence (the smoke test's audio)."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes(b"\0\0" * int(seconds * 16000))


@dataclass
class Datasets:
    """The prepared data: manifests by language and split."""
    root: Path
    langs: dict[str, dict[str, list[Clip]]] = field(default_factory=dict)

    def save(self) -> None:
        for lang, splits in self.langs.items():
            for name, clips in splits.items():
                write_manifest(self.root / f"{lang}_{name}.jsonl", clips)

    @classmethod
    def load(cls, root: Path) -> "Datasets":
        out = cls(root)
        for path in sorted(root.glob("*_*.jsonl")):
            lang, name = path.stem.split("_", 1)
            out.langs.setdefault(lang, {})[name] = read_manifest(path)
        return out

    def get(self, lang: str, name: str) -> list[Clip]:
        return self.langs.get(lang, {}).get(name, [])
