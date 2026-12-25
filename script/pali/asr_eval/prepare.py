#!/usr/bin/env python3
"""Stage 1: the test and training sets, as NeMo manifests in out/data.

  prepare.py --lab pali-speech-20270110.tar.gz --fleurs \
             --corpus sa:"CC BY 4.0":vaksancayah:/data/vaksancayah/manifest.jsonl

The lab's export is the eval set (every language; the only Pali). FLEURS
(Hindi, CC BY 4.0) is fetched from Hugging Face. Other corpora come as NeMo
manifests: check each one's licence first (IndicVoices is CC BY 4.0 but
gated; Vāksañcayaḥ's licence is to be checked). It also downloads every
model into the Hugging Face cache: nothing after this stage needs the
network (run_all.sh turns the hub off).
"""
from pathlib import Path

from pali_asr import cli, data, models


def smoke_clips(root: Path) -> list[data.Clip]:
    """A tiny made-up dataset: a few silent clips per language, fluent and learner, and some to train on."""
    lines = {
        "pi": [("namo tassa bhagavato", ""), ("evaṃ me sutaṃ", ""), ("buddhaṃ saraṇaṃ gacchāmi", ""), ("kahaṃ ajā", "kahaṃ ajā gatā")],
        "sa": [("saṅghaṃ śaraṇaṃ gacchāmi", ""), ("namaḥ śivāya", ""), ("ajā kutra", "")],
        "hi": [("namaste dosta", ""), ("rasoī kahāṁ hai", ""), ("mujhe bhūkha lagī hai", "")],
    }
    clips = []
    for lang, said in lines.items():
        for i, (text, meant) in enumerate(said):
            for fluency in ("fluent", "learner"):
                path = root / "smoke" / lang / f"{fluency}-{i}.wav"
                data.silent_wav(path, 1.0)
                clips.append(data.Clip(str(path), 1.0, lang, text, f"{fluency}-{lang}", fluency, meant if fluency == "learner" else "", "lab"))
        if lang != "pi":
            for i in range(30):  # "public" training data: two speakers per bucket so splits have some
                path = root / "smoke" / lang / f"train-{i}.wav"
                data.silent_wav(path, 0.5)
                clips.append(data.Clip(str(path), 0.5, lang, said[i % len(said)][0], f"speaker-{i}", source="smoke-public", licence="none (made up)"))
    return clips


def main() -> None:
    p = cli.parser(__doc__)
    p.add_argument("--lab", type=Path, help="the speech lab's export (.tar.gz or its folder)")
    p.add_argument("--fleurs", action="store_true", help="add FLEURS hi_in (Hindi, CC BY 4.0) from Hugging Face")
    p.add_argument("--fleurs-limit", type=int, help="at most this many FLEURS clips per split")
    p.add_argument("--corpus", action="append", default=[], metavar="LANG:LICENCE:NAME:MANIFEST", help="another corpus, as a NeMo manifest")
    p.add_argument("--no-fetch", action="store_true", help="don't download the models now (they're fetched so later stages need no network)")
    args = p.parse_args()
    work = cli.work(args)
    clips: list[data.Clip] = []
    if args.smoke:
        clips += smoke_clips(work.data)
    if args.lab:
        clips += data.lab_export(args.lab, work.data / "lab")
    if args.fleurs:
        clips += data.fleurs_hindi(work.data, args.fleurs_limit)
    for spec in args.corpus:
        lang, licence, name, manifest = spec.split(":", 3)
        clips += data.corpus(Path(manifest), lang, licence, name)
    if not clips:
        p.error("nothing to prepare: give --lab, --fleurs, --corpus or --smoke")
    sets = data.Datasets(work.data)
    for lang in sorted({c.lang for c in clips}):
        sets.langs[lang] = data.split([c for c in clips if c.lang == lang])
    sets.save()
    for lang, splits in sets.langs.items():
        sources = sorted({c.source for s in splits.values() for c in s})
        work.log(f"prepare: {lang}: " + ", ".join(f"{n} {len(s)} ({data.hours(s):.2f} h)" for n, s in splits.items()) + f"; from {', '.join(sources)}")
    if not args.smoke and not args.no_fetch:
        for name in dict.fromkeys(models.ZERO_SHOT + models.FINE_TUNE):
            try:
                work.log(f"prepare: fetched {name} into {models.fetch(name)}")
            except Exception as error:  # noqa: BLE001 - the run reports a model it can't load
                work.log(f"prepare: couldn't fetch {name}: {error}")


if __name__ == "__main__":
    main()
