#!/usr/bin/env python3
"""Stage 3: each trainable model fine-tuned on 1, 3 and 10 hours of each
language with training data (or all there is), the same steps and
augmentation each time; tested on that language, and on Pali by transfer
from Sanskrit and from Hindi (Pali has no training data of its own)."""
import time

from pali_asr import cli, config, data, models, pipeline


def main() -> None:
    p = cli.parser(__doc__)
    p.add_argument("--models", help="comma-separated (default: " + ",".join(models.FINE_TUNE) + ")")
    p.add_argument("--budgets", help="hours, comma-separated (default: " + ",".join(map(str, config.BUDGETS)) + ")")
    p.add_argument("--steps", type=int, default=config.STEPS)
    args = p.parse_args()
    work = cli.work(args)
    sets = data.Datasets.load(work.data)
    names = args.models.split(",") if args.models else (models.SMOKE if args.smoke else models.FINE_TUNE)
    budgets = [float(b) for b in args.budgets.split(",")] if args.budgets else (config.SMOKE_BUDGETS if args.smoke else config.BUDGETS)
    for lang in sorted(sets.langs):
        train = sets.get(lang, "train")
        if not train:
            work.log(f"finetune: no training data in {lang}")
            continue
        tested = [lang] + [target for target, sources in config.TRANSFER.items() if lang in sources and sets.get(target, "test")]
        used = -1.0
        for budget in budgets:
            subset = data.budget(train, budget)
            hours = data.hours(subset)
            if hours <= used:  # all there is was used by a smaller budget already
                work.log(f"finetune: {lang} {budget:g} h: only {hours:.2f} h, already run")
                continue
            used = hours
            for name in names:
                spec = models.MODELS[name]
                run = {"run": f"{name}-{lang}-{budget:g}h", "model": name, "licence": spec.licence, "kind": "fine_tune", "train_lang": lang,
                       "budget_hours": budget, "data_hours": hours, "steps": args.steps}

                def step(spec=spec, run=run, subset=subset, hours=hours):
                    started = time.monotonic()
                    if spec.loader == "fake":
                        recogniser = models.load(spec.name, trained_hours=hours)
                    else:  # pragma: no cover - GPU
                        checkpoint = work.path("checkpoints", f"{run['run']}.nemo")
                        if not checkpoint.exists():
                            pipeline.fine_tune_nemo(spec, subset, sets.get(lang, "dev"), args.steps, checkpoint, work)
                        recogniser = models.load(spec.name, args.device, checkpoint=str(checkpoint))
                    run["gpu_hours"] = 0.0 if spec.loader == "fake" else (time.monotonic() - started) / 3600
                    pipeline.evaluate(work, run, recogniser, sets, tested)

                pipeline.guarded(work, run, step)


if __name__ == "__main__":
    main()
