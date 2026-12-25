"""The recognisers compared, behind one interface: transcribe(clips, lang)
gives what each clip was heard as (any script). Real models import their
libraries only when loaded, so the rest runs anywhere.

- nemotron: NVIDIA Nemotron 3.5 ASR (streaming, multilingual, 0.6B; OpenMDW
  1.1), through NeMo, told the language where it takes a prompt (Hindi for
  Sanskrit and Pali, which it doesn't list).
- indicconformer-600m-hi / -sa: AI4Bharat's IndicConformer 600M
  multilingual (MIT) through transformers (its own code), in its Hindi and
  its Sanskrit mode, CTC decoding.
- For fine-tuning, NeMo checkpoints: Nemotron itself, and IndicConformer's
  per-language hybrid models (MIT), whose NeMo form can be trained.
- fake-a, fake-b: the smoke test's stand-ins, which "hear" the reference
  with errors that shrink with training, so every stage and the report run
  without a GPU or a download.

The library calls follow each model's card at the time of writing; a model
that fails to load or transcribe is logged and left out of the report, and
the run goes on.
"""
from __future__ import annotations

import hashlib
import time
from dataclasses import dataclass, field

from .data import Clip


@dataclass(frozen=True)
class Spec:
    name: str
    licence: str
    loader: str  # "nemo", "indic-hf" or "fake"
    source: str  # the model id
    mode: str = ""  # the language a model is told, or IndicConformer's mode
    prompt: dict = field(default_factory=dict)  # eval language → the language to tell it
    trainable: bool = False


MODELS: dict[str, Spec] = {s.name: s for s in [
    Spec("nemotron", "OpenMDW 1.1", "nemo", "nvidia/nemotron-3.5-asr-streaming-multilingual-0.6b",
         prompt={"hi": "hi", "sa": "hi", "pi": "hi"}, trainable=True),
    Spec("indicconformer-600m-hi", "MIT", "indic-hf", "ai4bharat/indic-conformer-600m-multilingual", mode="hi"),
    Spec("indicconformer-600m-sa", "MIT", "indic-hf", "ai4bharat/indic-conformer-600m-multilingual", mode="sa"),
    Spec("indicconformer-hi", "MIT", "nemo", "ai4bharat/indicconformer_stt_hi_hybrid_rnnt_large", trainable=True),
    Spec("indicconformer-sa", "MIT", "nemo", "ai4bharat/indicconformer_stt_sa_hybrid_rnnt_large", trainable=True),
    Spec("fake-a", "none (smoke test)", "fake", "a", trainable=True),
    Spec("fake-b", "none (smoke test)", "fake", "b", trainable=True),
]}

ZERO_SHOT = ["nemotron", "indicconformer-600m-hi", "indicconformer-600m-sa"]
FINE_TUNE = ["nemotron", "indicconformer-hi", "indicconformer-sa"]
SMOKE = ["fake-a", "fake-b"]


class Recogniser:
    spec: Spec

    def transcribe(self, clips: list[Clip], lang: str) -> list[str]:
        raise NotImplementedError


class Fake(Recogniser):
    """Hears the reference, dropping characters at a rate that falls with training hours."""

    def __init__(self, spec: Spec, trained_hours: float = 0.0, device: str = "cpu"):
        self.spec = spec
        base = {"a": 0.2, "b": 0.3}[spec.source]
        self.rate = base / (1 + 2000 * trained_hours)  # the smoke budgets are tiny

    def transcribe(self, clips: list[Clip], lang: str) -> list[str]:
        out = []
        for clip in clips:
            kept = [c for i, c in enumerate(clip.text_latin)
                    if int(hashlib.sha256(f"{self.spec.name}{clip.audio_filepath}{i}".encode()).hexdigest(), 16) % 1000 >= self.rate * 1000]
            time.sleep(0.001)
            out.append("".join(kept))
        return out


class Nemo(Recogniser):  # pragma: no cover - needs NeMo and the model
    def __init__(self, spec: Spec, checkpoint: str | None = None, device: str = "cuda"):
        from nemo.collections.asr.models import ASRModel

        self.spec = spec
        self.model = ASRModel.restore_from(checkpoint, map_location=device) if checkpoint else ASRModel.from_pretrained(spec.source, map_location=device)
        self.model.eval()
        if hasattr(self.model, "change_decoding_strategy") and hasattr(self.model, "cur_decoder"):
            self.model.cur_decoder = "ctc"  # IndicConformer's hybrid models: CTC, as the 600M is run

    def transcribe(self, clips: list[Clip], lang: str) -> list[str]:
        paths = [c.audio_filepath for c in clips]
        language = self.spec.prompt.get(lang)
        try:
            heard = self.model.transcribe(paths, batch_size=16, source_lang=language) if language else self.model.transcribe(paths, batch_size=16)
        except TypeError:  # no language prompt in this NeMo or model
            heard = self.model.transcribe(paths, batch_size=16)
        if isinstance(heard, tuple):  # hybrid models: (best, all)
            heard = heard[0]
        return [h.text if hasattr(h, "text") else str(h) for h in heard]


class IndicHf(Recogniser):  # pragma: no cover - needs transformers, torchaudio and the model
    def __init__(self, spec: Spec, device: str = "cuda"):
        import torch
        from transformers import AutoModel

        self.spec, self.torch, self.device = spec, torch, device
        self.model = AutoModel.from_pretrained(spec.source, trust_remote_code=True).to(device)

    def transcribe(self, clips: list[Clip], lang: str) -> list[str]:
        import torchaudio

        out = []
        for clip in clips:
            wav, rate = torchaudio.load(clip.audio_filepath)
            wav = torchaudio.functional.resample(wav.mean(0, keepdim=True), rate, 16000)
            with self.torch.no_grad():
                out.append(str(self.model(wav.to(self.device), self.spec.mode, "ctc")))
        return out


def fetch(name: str) -> str:  # pragma: no cover - needs the network
    """Downloads a model's files into the Hugging Face cache (prepare does this, so later stages run offline)."""
    from huggingface_hub import snapshot_download

    return snapshot_download(MODELS[name].source)


def load(name: str, device: str = "cuda", checkpoint: str | None = None, trained_hours: float = 0.0) -> Recogniser:
    spec = MODELS[name]
    if spec.loader == "fake":
        return Fake(spec, trained_hours)
    if spec.loader == "nemo":
        return Nemo(spec, checkpoint, device)
    return IndicHf(spec, device)
