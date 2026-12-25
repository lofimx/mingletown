#!/usr/bin/env python3
"""Stage 2: every model, untrained, on every language's test clips (with
the context step's result kept beside what was heard)."""
from pali_asr import cli, data, models, pipeline


def main() -> None:
    p = cli.parser(__doc__)
    p.add_argument("--models", help="comma-separated (default: " + ",".join(models.ZERO_SHOT) + ")")
    args = p.parse_args()
    work = cli.work(args)
    sets = data.Datasets.load(work.data)
    names = args.models.split(",") if args.models else (models.SMOKE if args.smoke else models.ZERO_SHOT)
    for name in names:
        spec = models.MODELS[name]
        run = {"run": f"{name}-zero", "model": name, "licence": spec.licence, "kind": "zero_shot", "budget_hours": 0}
        pipeline.guarded(work, run, lambda: pipeline.evaluate(work, run, models.load(name, args.device), sets, sorted(sets.langs)))


if __name__ == "__main__":
    main()
