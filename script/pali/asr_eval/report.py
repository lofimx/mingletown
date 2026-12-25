#!/usr/bin/env python3
"""Stage 5: out/report.md and out/report.json: the scores and each
language's verdict. Bring both back (doc/bort/research/)."""
import json

from pali_asr import cli, data
from pali_asr import report as reporting


def main() -> None:
    args = cli.parser(__doc__).parse_args()
    work = cli.work(args)
    runs = work.runs()
    results = {r["run"]: work.results(r["run"]) for r in runs}
    bench_path = work.root / "bench.json"
    bench = json.loads(bench_path.read_text(encoding="utf-8")) if bench_path.exists() else []
    sets = data.Datasets.load(work.data)
    data_hours = {lang: {"train": data.hours(s.get("train", [])), "test": data.hours(s.get("test", [])),
                         "sources": ", ".join(sorted({f"{c.source} ({c.licence})" if c.licence else c.source for split in s.values() for c in split}))}
                  for lang, s in sets.langs.items()}
    markdown, report_json = reporting.build(runs, results, bench, data_hours)
    work.path("report.md").write_text(markdown, encoding="utf-8")
    work.path("report.json").write_text(json.dumps(report_json, ensure_ascii=False, indent=1), encoding="utf-8")
    work.log(f"report: {work.root / 'report.md'}")
    for v in report_json["verdicts"]:
        work.log(f"verdict {v['lang']}: {v['winner'] or '–'}: {v['why']}")


if __name__ == "__main__":
    main()
