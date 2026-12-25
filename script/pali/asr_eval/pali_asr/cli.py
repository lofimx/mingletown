"""Arguments every stage takes."""
from __future__ import annotations

import argparse
from pathlib import Path

from .pipeline import Work


def parser(description: str) -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description=description)
    p.add_argument("--out", type=Path, default=Path("out"), help="the work folder (default: out)")
    p.add_argument("--smoke", action="store_true", help="the smoke test: synthetic clips and stand-in models, on CPU, in seconds")
    p.add_argument("--device", default="cuda", help="cuda or cpu (default: cuda)")
    return p


def work(args) -> Work:
    args.out.mkdir(parents=True, exist_ok=True)
    return Work(args.out.resolve())
