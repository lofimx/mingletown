#!/usr/bin/env bash
# The whole ASR comparison, unattended and resumable (each finished stage
# leaves a marker in $OUT/markers; run it again to carry on after a
# failure; delete a marker to run that stage again). Everything is logged
# to $OUT/log.txt. No network after prepare, and no Claude Code.
#
#   LAB=pali-speech-20270110.tar.gz FLEURS=1 script/pali/asr_eval/run_all.sh
#   SMOKE=1 OUT=/tmp/asr-smoke script/pali/asr_eval/run_all.sh   # seconds, on CPU
#
# Environment: OUT (default out), LAB (the lab's export), FLEURS=1,
# CORPORA (space-separated LANG:LICENCE:NAME:MANIFEST), DEVICE (cuda),
# SMOKE=1, and EXTRA_FINETUNE (more arguments for finetune.py, e.g.
# "--budgets 1,3 --steps 1000").
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="$(mkdir -p "${OUT:-out}" && cd "${OUT:-out}" && pwd)"
DEVICE="${DEVICE:-cuda}"
COMMON=(--out "$OUT" --device "$DEVICE")
[ -n "${SMOKE:-}" ] && COMMON+=(--smoke)
mkdir -p "$OUT/markers"
export PYTHONPATH="$HERE${PYTHONPATH:+:$PYTHONPATH}"

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" | tee -a "$OUT/log.txt"; }

stage() {
    local name="$1"; shift
    if [ -f "$OUT/markers/$name" ]; then
        log "$name: done before, skipped"
        return
    fi
    log "$name: starting"
    if python3 "$HERE/$name.py" "${COMMON[@]}" "$@" 2>>"$OUT/log.txt"; then
        touch "$OUT/markers/$name"
        log "$name: done"
    else
        log "$name: FAILED (see $OUT/log.txt); fix it and run again to carry on from here"
        exit 1
    fi
}

PREPARE=()
[ -n "${LAB:-}" ] && PREPARE+=(--lab "$LAB")
[ -n "${FLEURS:-}" ] && PREPARE+=(--fleurs)
for corpus in ${CORPORA:-}; do PREPARE+=(--corpus "$corpus"); done

stage prepare "${PREPARE[@]}"
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 # no network after prepare
[ -f /eval/pip-freeze.txt ] && cp /eval/pip-freeze.txt "$OUT/pip-freeze.txt" # the image's exact packages, for the report
stage zero_shot
# shellcheck disable=SC2086
stage finetune ${EXTRA_FINETUNE:-}
stage bench_cpu
stage report
log "finished: $OUT/report.md"
