#!/usr/bin/env python3
"""Stage 4: how fast each model runs on CPU (production is a CPU server;
the browser is the long-term hope): the real-time factor on a few test
clips per language, and, where a model exports to ONNX, its encoder
quantised to int8."""
import json

from pali_asr import cli, config, data, models, pipeline


def main() -> None:
    p = cli.parser(__doc__)
    p.add_argument("--models", help="comma-separated (default: every zero-shot and trainable model)")
    args = p.parse_args()
    work = cli.work(args)
    sets = data.Datasets.load(work.data)
    names = args.models.split(",") if args.models else (models.SMOKE if args.smoke else list(dict.fromkeys(models.ZERO_SHOT + models.FINE_TUNE)))
    results = []
    for name in names:
        spec = models.MODELS[name]
        for lang in sorted(sets.langs):
            clips = sets.get(lang, "test")[: config.BENCH_CLIPS]
            if not clips:
                continue
            try:
                results.append(pipeline.bench(spec, clips, lang))
                work.log(f"bench: {name} {lang}: RTF {results[-1]['rtf']:.3f}")
            except Exception as error:  # noqa: BLE001
                work.log(f"bench: {name} {lang}: FAILED {error}")
        if spec.loader == "nemo":
            try:
                int8 = pipeline.int8_bench(spec, sets.get(sorted(sets.langs)[0], "test")[: config.BENCH_CLIPS], work)
                if int8:
                    results.append(int8)
            except Exception as error:  # noqa: BLE001
                work.log(f"bench: {name} int8: not measured ({error})")
    work.path("bench.json").write_text(json.dumps(results, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
