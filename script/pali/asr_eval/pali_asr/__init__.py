"""The Pali world's ASR comparison (plans/2026-12-24-pali-first-pass.md, phase 8).

The pure parts (text, metrics, context, data, report) need only the
standard library, so they're tested anywhere (tests/, python3 -m unittest);
the models (pali_asr.models) import NeMo, transformers and torch only when
a real one is loaded.
"""
