"""The stages' shared machinery: the work folder, its log, the markers that
make run_all.sh resumable, and running a recogniser over the test sets.

out/
  log.txt              everything, timestamped
  markers/<stage>      a stage that finished (run_all.sh skips it)
  data/<lang>_<split>.jsonl
  runs/<run>.json      each run: model, licence, kind, budget, hours, errors
  results/<run>.jsonl  each clip: what was said, meant and heard
  checkpoints/         fine-tuned models (big; not part of the report)
  bench.json, report.md, report.json
"""
from __future__ import annotations

import json
import time
import traceback
from dataclasses import dataclass
from pathlib import Path

from . import config, context, data, models
from . import text as script


@dataclass(frozen=True)
class Work:
    root: Path

    @property
    def data(self) -> Path:
        return self.root / "data"

    def path(self, *parts: str) -> Path:
        p = self.root.joinpath(*parts)
        p.parent.mkdir(parents=True, exist_ok=True)
        return p

    def log(self, message: str) -> None:
        line = f"{time.strftime('%Y-%m-%d %H:%M:%S')} {message}"
        print(line, flush=True)
        with self.path("log.txt").open("a", encoding="utf-8") as f:
            f.write(line + "\n")

    def save_run(self, run: dict) -> None:
        self.path("runs", f"{run['run']}.json").write_text(json.dumps(run, ensure_ascii=False, indent=1), encoding="utf-8")

    def runs(self) -> list[dict]:
        return [json.loads(p.read_text(encoding="utf-8")) for p in sorted((self.root / "runs").glob("*.json"))]

    def results(self, run: str) -> list[dict]:
        path = self.root / "results" / f"{run}.jsonl"
        return [json.loads(l) for l in path.read_text(encoding="utf-8").splitlines() if l.strip()] if path.exists() else []


def evaluate(work: Work, run: dict, recogniser: models.Recogniser, sets: data.Datasets, langs: list[str]) -> None:
    """Transcribes every test clip of +langs+, and writes each with the context step's result."""
    rows = []
    for lang in langs:
        test = sets.get(lang, "test")
        if not test:
            continue
        words = context.vocabulary([c.meant for c in test], lang)
        started = time.monotonic()
        heard = recogniser.transcribe(test, lang)
        work.log(f"{run['run']}: {lang}, {len(test)} clips in {time.monotonic() - started:.1f} s")
        for clip, h in zip(test, heard):
            latin = script.normalise(h, lang)
            rows.append({"run": run["run"], "lang": lang, "audio": clip.audio_filepath, "speaker": clip.speaker, "fluency": clip.fluency,
                         "source": clip.source, "reference": clip.text_latin, "meant": clip.meant, "heard": h, "heard_latin": latin,
                         "snapped": context.snap(latin, words, lang)})
    work.path("results", f"{run['run']}.jsonl").write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")


def guarded(work: Work, run: dict, step) -> None:
    """Runs one model's step, logging a failure in its run and going on (the run is unattended)."""
    try:
        step()
    except Exception as error:  # noqa: BLE001 - any model failure is reported, not fatal
        run["error"] = f"{type(error).__name__}: {error}"
        work.log(f"{run['run']}: FAILED {run['error']}\n{traceback.format_exc()}")
    work.save_run(run)


def fine_tune_nemo(spec: models.Spec, train: list[data.Clip], dev: list[data.Clip], steps: int, out: Path, work: Work) -> None:  # pragma: no cover - GPU
    """Fine-tunes a NeMo checkpoint: the same steps, learning rate and augmentation for every model and budget."""
    import lightning.pytorch as pl
    from nemo.collections.asr.models import ASRModel
    from omegaconf import open_dict

    train_manifest, dev_manifest = out.with_suffix(".train.jsonl"), out.with_suffix(".dev.jsonl")
    data.write_manifest(train_manifest, train)
    data.write_manifest(dev_manifest, dev or train[:50])
    model = ASRModel.from_pretrained(spec.source)
    if hasattr(model, "cur_decoder"):
        model.cur_decoder = "ctc"
    with open_dict(model.cfg):
        for key, manifest, shuffle in (("train_ds", train_manifest, True), ("validation_ds", dev_manifest, False)):
            model.cfg[key].manifest_filepath = str(manifest)
            model.cfg[key].batch_size = 16
            model.cfg[key].shuffle = shuffle
            model.cfg[key].is_tarred = False
            model.cfg[key].tarred_audio_filepaths = None
        model.cfg.train_ds.augmentor = {"white_noise": {"prob": 0.5, "min_level": -90, "max_level": -46},
                                        "gain": {"prob": 0.5, "min_gain_dbfs": -10, "max_gain_dbfs": 10}}
        model.cfg.optim.lr = 1e-4
        model.cfg.optim.sched = {"name": "CosineAnnealing", "warmup_steps": steps // 10, "min_lr": 1e-6}
    model.setup_training_data(model.cfg.train_ds)
    model.setup_multiple_validation_data(model.cfg.validation_ds)
    model.setup_optimization(model.cfg.optim)
    trainer = pl.Trainer(devices=1, accelerator="gpu", max_steps=steps, precision="bf16-mixed", logger=False,
                         enable_checkpointing=False, val_check_interval=min(500, steps), log_every_n_steps=50)
    model.set_trainer(trainer)
    trainer.fit(model)
    model.save_to(str(out))
    work.log(f"saved {out}")


def bench(spec: models.Spec, clips: list[data.Clip], lang: str) -> dict:
    """The real-time factor on CPU (seconds taken per second of audio; below 1 is faster than speech)."""
    recogniser = models.load(spec.name, device="cpu")
    recogniser.transcribe(clips[:1], lang)  # warm up
    started = time.monotonic()
    recogniser.transcribe(clips, lang)
    taken = time.monotonic() - started
    audio = sum(c.duration for c in clips)
    return {"model": spec.name, "lang": lang, "clips": len(clips), "audio_seconds": audio, "seconds": taken, "rtf": taken / audio if audio else None}


def int8_bench(spec: models.Spec, clips: list[data.Clip], work: Work) -> dict | None:  # pragma: no cover - needs NeMo and onnxruntime
    """Where a model exports to ONNX: its encoder quantised to int8, timed on CPU (the browser's long-term hope)."""
    import numpy as np
    import onnxruntime
    from nemo.collections.asr.models import ASRModel
    from onnxruntime.quantization import QuantType, quantize_dynamic

    model = ASRModel.from_pretrained(spec.source, map_location="cpu")
    onnx_path = work.path("onnx", f"{spec.name}.onnx")
    model.export(str(onnx_path))
    int8 = onnx_path.with_suffix(".int8.onnx")
    quantize_dynamic(str(onnx_path), str(int8), weight_type=QuantType.QInt8)
    session = onnxruntime.InferenceSession(str(int8), providers=["CPUExecutionProvider"])
    feeds = {i.name: i for i in session.get_inputs()}
    started, audio = time.monotonic(), 0.0
    for clip in clips:
        frames = int(clip.duration * 100)
        signal = np.zeros((1, 80, frames), dtype=np.float32)  # the encoder's input: features, not audio; timing only
        session.run(None, {name: signal if "signal" in name or "audio" in name else np.array([frames], dtype=np.int64) for name in feeds})
        audio += clip.duration
    return {"model": spec.name, "int8_encoder_rtf": (time.monotonic() - started) / audio if audio else None}
