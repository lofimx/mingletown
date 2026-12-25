# The ASR comparison on an NVIDIA GPU machine, independent of the host's
# Python and CUDA. Build from the repository's root (it copies the app's
# letter tables beside the scripts):
#
#   docker build -f script/pali/asr_eval/Dockerfile -t pali-asr-eval .
#   docker run --gpus all -v "$PWD/asr-work:/work" -v pali-hf:/root/.cache/huggingface \
#     -e OUT=/work/out -e LAB=/work/pali-speech.tar.gz -e FLEURS=1 pali-asr-eval
#
# See README.md for the rest.
FROM nvidia/cuda:12.8.1-cudnn-runtime-ubuntu24.04

RUN apt-get update -qq && \
    apt-get install --no-install-recommends -y python3 python3-venv python3-dev build-essential git libsndfile1 ffmpeg && \
    rm -rf /var/lib/apt/lists/*
RUN python3 -m venv /venv
ENV PATH=/venv/bin:$PATH PYTHONUNBUFFERED=1

WORKDIR /eval
COPY script/pali/asr_eval/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && pip freeze > /eval/pip-freeze.txt
COPY script/pali/asr_eval/ /eval/
COPY app/frontend/pali/core/scripts.json /eval/pali_asr/scripts.json
COPY test/fixtures/files/pali/script_pairs.json /eval/tests/script_pairs.json
RUN python3 -m unittest discover -s tests -t . -k Text -k Metrics -k Data -k Report && \
    python3 -c "from nemo.collections.asr.models import ASRModel; import lightning.pytorch, transformers, librosa, onnxruntime, huggingface_hub, datasets, soundfile; from onnxruntime.quantization import quantize_dynamic"

ENTRYPOINT ["/eval/run_all.sh"]
