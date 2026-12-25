"""What the comparison runs, and how it's judged (plans/2026-12-24-pali-first-pass.md,
"ASR comparison"; verdict rule confirmed by Steven, 2026-12-24)."""

# Usable: CER on fluent speech, with context, at most this.
THRESHOLDS = {"hi": 0.10, "sa": 0.15, "pi": 0.15}
LANGUAGE_NAMES = {"hi": "Hindi", "sa": "Sanskrit", "pi": "Pali"}

# Fine-tuning budgets, in hours of training data (or all there is), each the same number of steps.
BUDGETS = (1, 3, 10)
STEPS = 3000
SMOKE_BUDGETS = (0.001, 0.002)

# Pali has no training data of its own: it's tested by transfer from these.
TRANSFER = {"pi": ("sa", "hi")}

# How many test clips the CPU benchmark transcribes per model.
BENCH_CLIPS = 20
