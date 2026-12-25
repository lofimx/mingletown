"""The report: scores per run and language, and the verdict per language.

For each run (a model, zero-shot or fine-tuned on a budget, perhaps on
another language) and each language it was tested on: CER on fluent
speech as heard and after the context step (the thresholds apply to the
latter), CER on learner speech, WER and sandhi-normalised WER (fluent),
and intent accuracy (learner clips: after the context step, is it what they
meant?).

Verdict rule (Steven, 2026-12-24): for each language, the model with the
lowest fluent CER (with context) at the smallest budget that reaches
usable (config.THRESHOLDS), ties (within half a point) broken on learner
CER, then CPU speed.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass

from . import config, metrics

TIE = 0.005


@dataclass(frozen=True)
class Score:
    run: str
    model: str
    licence: str
    lang: str
    trained_on: str
    budget_hours: float
    fluent_clips: int
    learner_clips: int
    cer_fluent: float | None
    cer_fluent_context: float | None
    cer_learner: float | None
    wer_fluent: float | None
    sandhi_wer_fluent: float | None
    intent: float | None
    rtf: float | None


def rate(rows: list[dict], measure, field: str = "heard_latin") -> float | None:
    if not rows:
        return None
    total = metrics.Rate(0, 0)
    for r in rows:
        total += measure(r["reference"], r[field], r["lang"])
    return total.rate


def scores(runs: list[dict], results: dict[str, list[dict]], bench: list[dict]) -> list[Score]:
    rtf = {(b["model"], b["lang"]): b.get("rtf") for b in bench}
    out = []
    for run in runs:
        if run.get("error"):
            continue
        rows = results.get(run["run"], [])
        for lang in sorted({r["lang"] for r in rows}):
            fluent = [r for r in rows if r["lang"] == lang and r["fluency"] == "fluent"]
            learner = [r for r in rows if r["lang"] == lang and r["fluency"] == "learner"]
            intent = sum(metrics.canonical(r["snapped"], lang) == metrics.canonical(r["meant"], lang) for r in learner) / len(learner) if learner else None
            out.append(Score(
                run=run["run"], model=run["model"], licence=run["licence"], lang=lang, trained_on=run.get("train_lang", ""),
                budget_hours=run.get("budget_hours", 0.0), fluent_clips=len(fluent), learner_clips=len(learner),
                cer_fluent=rate(fluent, metrics.cer), cer_fluent_context=rate(fluent, metrics.cer, "snapped"),
                cer_learner=rate(learner, metrics.cer, "snapped"), wer_fluent=rate(fluent, metrics.wer),
                sandhi_wer_fluent=rate(fluent, metrics.sandhi_wer), intent=intent,
                rtf=rtf.get((run["model"], lang)) or rtf.get((run["model"].split("+")[0], lang)),
            ))
    return out


def verdict(lang: str, all_scores: list[Score]) -> dict:
    threshold = config.THRESHOLDS[lang]
    candidates = [s for s in all_scores if s.lang == lang and s.cer_fluent_context is not None]
    if not candidates:
        return {"lang": lang, "threshold": threshold, "winner": None, "why": "no fluent clips were tested in this language yet"}
    usable = [s for s in candidates if s.cer_fluent_context <= threshold]
    if not usable:
        best = min(candidates, key=lambda s: s.cer_fluent_context)
        return {"lang": lang, "threshold": threshold, "winner": None, "best": best.run,
                "why": f"none usable yet: the best, {best.run}, has {best.cer_fluent_context:.1%} CER on fluent speech (with context)"}
    smallest = min(s.budget_hours for s in usable)
    at = sorted((s for s in usable if s.budget_hours == smallest), key=lambda s: s.cer_fluent_context)
    tied = [s for s in at if s.cer_fluent_context - at[0].cer_fluent_context <= TIE]
    winner = min(tied, key=lambda s: (s.cer_learner if s.cer_learner is not None else 1.0, s.rtf if s.rtf is not None else float("inf")))
    budget = "zero-shot" if smallest == 0 else f"{smallest:g} h of {config.LANGUAGE_NAMES.get(winner.trained_on, winner.trained_on)}"
    tie = f", ahead of {', '.join(s.run for s in tied if s is not winner)} on learner CER and speed" if len(tied) > 1 else ""
    return {"lang": lang, "threshold": threshold, "winner": winner.run, "model": winner.model, "budget": budget,
            "why": f"{winner.cer_fluent_context:.1%} CER on fluent speech with context ({budget}){tie}"}


def pct(x: float | None) -> str:
    return "–" if x is None else f"{x:.1%}"


def markdown(all_scores: list[Score], verdicts: list[dict], runs: list[dict], data_hours: dict, bench: list[dict]) -> str:
    lines = ["# Pali world: ASR comparison", "",
             "Plan: `doc/bort/plans/2026-12-24-pali-first-pass.md` (\"ASR comparison\"). CER is the headline (Sanskrit and Pali fuse words); "
             "the thresholds apply to fluent speech after the context step: "
             + ", ".join(f"{config.LANGUAGE_NAMES[l]} ≤ {t:.0%}" for l, t in config.THRESHOLDS.items()) + ". "
             "The context step (offline) snaps each heard word to a clearly closest word of the context, here every word of that "
             "language's test lines, as the game knows the words in play; it never invents words.", "", "## Verdicts", ""]
    for v in verdicts:
        lines.append(f"- **{config.LANGUAGE_NAMES[v['lang']]}:** " + (f"`{v['winner']}`: {v['why']}." if v["winner"] else v["why"] + "."))
    for lang in config.THRESHOLDS:
        rows = [s for s in all_scores if s.lang == lang]
        if not rows:
            continue
        lines += ["", f"## {config.LANGUAGE_NAMES[lang]}", "",
                  "| Run | Model | Trained on | Budget | Fluent clips | CER fluent | CER fluent + context | Learner clips | CER learner + context | WER fluent | Sandhi WER fluent | Intent (learner) | CPU RTF | Licence |",
                  "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
        for s in sorted(rows, key=lambda s: (s.budget_hours, s.cer_fluent_context if s.cer_fluent_context is not None else 9)):
            budget = "zero-shot" if s.budget_hours == 0 else f"{s.budget_hours:g} h"
            rtf = "–" if s.rtf is None else f"{s.rtf:.2f}"
            lines.append(f"| {s.run} | {s.model} | {config.LANGUAGE_NAMES.get(s.trained_on, '–')} | {budget} | {s.fluent_clips} | {pct(s.cer_fluent)} | "
                         f"{pct(s.cer_fluent_context)} | {s.learner_clips} | {pct(s.cer_learner)} | {pct(s.wer_fluent)} | {pct(s.sandhi_wer_fluent)} | "
                         f"{pct(s.intent)} | {rtf} | {s.licence} |")
    gpu = sum(r.get("gpu_hours", 0) for r in runs)
    lines += ["", "## Data and compute", "",
              *(f"- {config.LANGUAGE_NAMES.get(l, l)}: {h['train']:.2f} h to train on, {h['test']:.2f} h to test ({h['sources']})" for l, h in sorted(data_hours.items())),
              f"- GPU time for fine-tuning: {gpu:.2f} h", ""]
    int8 = [b for b in bench if b.get("int8_encoder_rtf") is not None]
    if int8:
        lines += ["## Int8 encoders on CPU", "", *(f"- {b['model']}: real-time factor {b['int8_encoder_rtf']:.2f} (encoder only)" for b in int8), ""]
    failed = [r for r in runs if r.get("error")]
    if failed:
        lines += ["## Runs that failed", "", *(f"- {r['run']}: {r['error']}" for r in failed), ""]
    lines += ["## Licences", "", *sorted({f"- {r['model']}: {r['licence']}" for r in runs}), "",
              "Lab recordings: used under each speaker's consent (the export's README); delete them when this work is done.", ""]
    return "\n".join(lines)


def build(runs: list[dict], results: dict[str, list[dict]], bench: list[dict], data_hours: dict) -> tuple[str, dict]:
    all_scores = scores(runs, results, bench)
    verdicts = [verdict(lang, all_scores) for lang in config.THRESHOLDS]
    return markdown(all_scores, verdicts, runs, data_hours, bench), {
        "verdicts": verdicts, "scores": [asdict(s) for s in all_scores], "runs": runs, "data_hours": data_hours, "bench": bench}
