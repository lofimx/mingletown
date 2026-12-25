# Pali world: the ASR comparison

Which recogniser gives the best Hindi (the living language) and Sanskrit
and Pali (the learning goal), with the least customisation and training?
The plan is `doc/bort/plans/2026-12-24-pali-first-pass.md` ("ASR
comparison"). These scripts run unattended on an NVIDIA GPU machine, with
no Claude Code and no network after the first stage, and write a report to
bring back to `doc/bort/research/`.

## What it compares

- **Zero-shot:** Nemotron 3.5 ASR (streaming multilingual 0.6B, OpenMDW
  1.1; told "Hindi" where it takes a language prompt) and AI4Bharat's
  IndicConformer 600M (MIT) in its Hindi and its Sanskrit mode, on every
  language.
- **Fine-tuned:** Nemotron, and IndicConformer's Hindi and Sanskrit NeMo
  models, on 1, 3 and 10 hours of each language that has training data (or
  all there is), 3000 steps each, the same learning rate and augmentation.
  Pali has no training data: it's tested **by transfer**, on models tuned on
  Sanskrit and on Hindi.
- **CPU speed:** the real-time factor on a few test clips per language, and
  each NeMo model's encoder exported to ONNX and quantised to int8.

**Not yet: French and Japanese.** They need clips first, and a path of
their own through the text module, which transliterates Indic scripts:
French as it is (case and punctuation aside), Japanese by its kana.
`ele-sage/whisper-large-v3-turbo-fr-quebecois` (MIT) is worth adding for
Québec's French.

## The data

1. **The lab's recordings** (the eval set, every language, the only
   Pali): in the speech lab (`/pali/admin/speech`), record, say whether the
   speaker is fluent or a learner (and what a learner meant to say, if it
   differs), tick the speaker's consent, save; then **Export (Devanagari)**.
   Transcripts are what was actually said, so a learner's mistakes aren't
   counted against the recogniser. Aim for at least 30 clips per language
   from fluent speakers; the thresholds apply to them.
2. **FLEURS hi_in** (Hindi, CC BY 4.0): fetched by `prepare` with `FLEURS=1`.
3. **Other corpora** as NeMo manifests (`audio_filepath`, `duration`,
   `text` in Devanagari or Latin, optional `speaker`): IndicVoices (Hindi,
   CC BY 4.0, gated on Hugging Face: accept its terms and download it
   yourself), a Sanskrit corpus such as Vāksañcayaḥ (**check its licence
   first**). Pass each as `LANG:LICENCE:NAME:MANIFEST` in `CORPORA`.

Public clips are split by speaker, 80 / 10 / 10; the lab's are all test.

## Running it

On the GPU machine, from a checkout of the repository:

```bash
docker build -f script/pali/asr_eval/Dockerfile -t pali-asr-eval .
mkdir -p asr-work && cp ~/Downloads/pali-speech-*.tar.gz asr-work/pali-speech.tar.gz
docker run --gpus all -v "$PWD/asr-work:/work" -v pali-hf:/root/.cache/huggingface \
  -e OUT=/work/out -e LAB=/work/pali-speech.tar.gz -e FLEURS=1 \
  -e CORPORA="sa:CC-BY-4.0:vaksancayah:/work/vaksancayah/manifest.jsonl" \
  pali-asr-eval
```

(Mount a corpus's folder under `/work` so its manifest's paths resolve.)
torch 2.15's wheels are built for CUDA 13.2, which needs a recent NVIDIA
driver: check `nvidia-smi` shows CUDA 13.2 or later before a long run
(`docker run --gpus all --rm --entrypoint python3 pali-asr-eval -c "import torch; print(torch.cuda.is_available())"`).
Without Docker: Python 3.12, `pip install -r requirements.txt`, then
`LAB=... FLEURS=1 script/pali/asr_eval/run_all.sh`.

`run_all.sh` runs `prepare`, `zero_shot`, `finetune`, `bench_cpu` and
`report`, logging everything to `out/log.txt`. Each finished stage leaves a
marker in `out/markers/`: after a failure, fix it and run again to carry on
(delete a marker to redo that stage). A model that fails to load or
transcribe is logged, listed in the report and skipped; the run goes on.
`EXTRA_FINETUNE="--budgets 1,3 --steps 1000"` shortens fine-tuning.

**Bring back** `out/report.md`, `out/report.json`, `out/log.txt` and
`out/pip-freeze.txt` (not the checkpoints, data or audio). Then delete the
lab's recordings from that machine, as the speakers' consent asks.

## The report

Per language: CER on fluent speech as heard and after the context step
(the headline: Sanskrit and Pali fuse words), CER on learner speech, WER
and sandhi-normalised WER, intent accuracy (learner clips: after the
context step, is it what they meant?), CPU real-time factor and licence.
Text is scored exactly as the game and the lab score it: both sides
transliterated to canonical Latin with the app's own letter tables.

The **context step** runs offline: each heard word that is clearly closest
to a word in play (here, every word of that language's test lines) and
within a third of its length in edits becomes that word. It never invents
words. (The game's own clean-up only changes the script.)

**Verdict** (Steven, 2026-12-24): for each language, the model with the
lowest fluent CER with context at the smallest budget that reaches
usable (**Hindi ≤ 10%, Sanskrit and Pali ≤ 15%**), ties broken on learner
CER, then CPU speed.

## Tests and the smoke run

```bash
cd script/pali/asr_eval && python3 -m unittest discover -s tests -t .
SMOKE=1 DEVICE=cpu OUT=/tmp/asr-smoke script/pali/asr_eval/run_all.sh
```

The tests (standard library only; also in CI) check the transliteration
against the app's shared fixture, the metrics, the context step, the data
splits and budgets, the verdict rule, and run the whole pipeline with
made-up silent clips and two stand-in models (`fake-a`, `fake-b`) whose
errors shrink with training. They don't load the real models: the NeMo and
Hugging Face calls follow each model's card, and are first exercised on the
GPU machine.
