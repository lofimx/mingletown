#!/usr/bin/env bash
# Fetches the Pali world's browser speech engines into public/pali/speech/
# (plans/2026-12-24-pali-first-pass.md, phase 2): pinned revisions from
# Hugging Face, each file checked against its SHA-256, so nothing is loaded
# from a CDN at runtime. Also copies onnxruntime-web's wasm from node_modules
# (run npm install first).
#
#   script/pali/import_speech.sh              # every engine (about 430 MB)
#   script/pali/import_speech.sh kitten-nano  # only these engines
#
# Engines: kitten-nano kitten-pico kitten-mini (Apache-2.0), kokoro
# (Apache-2.0, lab only: 86 MB), piper (lab only: MIT weights, but the Hindi
# voices' datasets are non-commercial). Files already present with the right
# checksum aren't fetched again.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEST="$ROOT/public/pali/speech"
WANTED="${*:-kitten-nano kitten-pico kitten-mini kokoro piper}"

# engine  repository  revision  path  sha256
PINS="
kitten-nano KittenML/kitten-tts-2-nano 0843ae614780b04e4260c91b601e374c4b81250d kitten_tts_2_nano_hi.onnx 6345d5d67974741e7e6c60f3e90bb0df0785ee759c439150755f32b5c7e138b3
kitten-nano KittenML/kitten-tts-2-nano 0843ae614780b04e4260c91b601e374c4b81250d voices_hi.npz 10a0e6474419bfda843adede81ca3cb22cfd428319a40979ecb26761fb2cce3d
kitten-nano KittenML/kitten-tts-2-nano 0843ae614780b04e4260c91b601e374c4b81250d vocab.json f96ba7baac25095152c28d9d23bca33685cd7411aad802f9fb1c9a3d2b06d046
kitten-nano KittenML/kitten-tts-2-nano 0843ae614780b04e4260c91b601e374c4b81250d config.json 165db76ea801f743b41ab922bdb50d0fcd40ea2b03db1dd0c9c3ce240cf73db7
kitten-pico KittenML/kitten-tts-2-pico a5632deac7d92f6178db814d933eba746a97f2dc kitten_tts_2_pico_hi.onnx e3aacac1778262fbd0abc2b20aeb5527d2ca936c35c8f03495c4f303a04f8dbf
kitten-pico KittenML/kitten-tts-2-pico a5632deac7d92f6178db814d933eba746a97f2dc voices_hi.npz 4d79ee747ab9d066dfb825e2125a131af0fa78f921535f839aef0f45a235c701
kitten-pico KittenML/kitten-tts-2-pico a5632deac7d92f6178db814d933eba746a97f2dc vocab.json f96ba7baac25095152c28d9d23bca33685cd7411aad802f9fb1c9a3d2b06d046
kitten-pico KittenML/kitten-tts-2-pico a5632deac7d92f6178db814d933eba746a97f2dc config.json 1600abd72549d49eca909e12778e3562a7999f2aa90686072952f48a427a63b2
kitten-mini KittenML/kitten-tts-2-mini 8e89ae2a718ee4bb893c67d67657e520e6112faf kitten_tts_2_mini_int4.onnx 1b81e037d2381934d1c3d13dd63b5cbf7243cf78273d4135b5aa7288ff93d2a8
kitten-mini KittenML/kitten-tts-2-mini 8e89ae2a718ee4bb893c67d67657e520e6112faf voices_hi.npz ce6d14445f10b16347daa9385f411d87f8cc73d989f5467c0fd975abdf906329
kitten-mini KittenML/kitten-tts-2-mini 8e89ae2a718ee4bb893c67d67657e520e6112faf vocab.json b007200ac2a7973ac25c509f8346815076b9d9f33758cb0bfe4de99e2f58f851
kitten-mini KittenML/kitten-tts-2-mini 8e89ae2a718ee4bb893c67d67657e520e6112faf config.json fb960637bf495a6cd363044ca4fb5d358cb7eba7fb3eb233c1914455f64e72fa
kokoro onnx-community/Kokoro-82M-v1.0-ONNX 1939ad2a8e416c0acfeecc08a694d14ef25f2231 onnx/model_q8f16.onnx 04c658aec1b6008857c2ad10f8c589d4180d0ec427e7e6118ceb487e215c3cd0
kokoro onnx-community/Kokoro-82M-v1.0-ONNX 1939ad2a8e416c0acfeecc08a694d14ef25f2231 tokenizer.json 77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34
kokoro onnx-community/Kokoro-82M-v1.0-ONNX 1939ad2a8e416c0acfeecc08a694d14ef25f2231 voices/hf_alpha.bin 040be6a4425411cc01fda5fd06693c76bfa78572632852bc8cda9c99232ffb56
kokoro onnx-community/Kokoro-82M-v1.0-ONNX 1939ad2a8e416c0acfeecc08a694d14ef25f2231 voices/hf_beta.bin cd83ae0bb9b2e4e4fb92b4973bd8d1822ca0036d3c498bf4fc89aa8e33917cc7
kokoro onnx-community/Kokoro-82M-v1.0-ONNX 1939ad2a8e416c0acfeecc08a694d14ef25f2231 voices/hm_omega.bin b02d9222d9ed00ce26b302173a862c2c93f96cc40b5c422b8d14910b9ff34137
kokoro onnx-community/Kokoro-82M-v1.0-ONNX 1939ad2a8e416c0acfeecc08a694d14ef25f2231 voices/hm_psi.bin 644daf88ba8aeb7bd08950bbdcd4453bb280864e49dc4df93fabc6be32e03f37
piper rhasspy/piper-voices 6f75de497640247e030d7607ac2a5fe335b6f8e9 hi/hi_IN/pratham/medium/hi_IN-pratham-medium.onnx 169964b0871667f6793416d4b35e97357a68ba1ad01df8580c28048989ee7693
piper rhasspy/piper-voices 6f75de497640247e030d7607ac2a5fe335b6f8e9 hi/hi_IN/pratham/medium/hi_IN-pratham-medium.onnx.json b68edd2cd7950dd436314013b7cd12e9699e5a3f6fe5af5af94294cf6aa7b9fd
piper rhasspy/piper-voices 6f75de497640247e030d7607ac2a5fe335b6f8e9 hi/hi_IN/priyamvada/medium/hi_IN-priyamvada-medium.onnx aa63bcf2cd493b55a450f280e23cf77f03afc9af7015e6e5acd43b652f166c88
piper rhasspy/piper-voices 6f75de497640247e030d7607ac2a5fe335b6f8e9 hi/hi_IN/priyamvada/medium/hi_IN-priyamvada-medium.onnx.json 5efc0ccf7529f3528996d46e0fac1f969f681d44a8e55bfa6236ff8841b5d52d
piper rhasspy/piper-voices 6f75de497640247e030d7607ac2a5fe335b6f8e9 hi/hi_IN/rohan/medium/hi_IN-rohan-medium.onnx e82106e40596a508ee0fabea75cdcd0386cb2a7df87a26e81aef9b08d79eb592
piper rhasspy/piper-voices 6f75de497640247e030d7607ac2a5fe335b6f8e9 hi/hi_IN/rohan/medium/hi_IN-rohan-medium.onnx.json 1432f8a0649ffdd1ef43a78f2289028a5e2a9eecb9e4d3cb0071da26badc90ec
"

sha() { sha256sum "$1" | cut -d' ' -f1; }

echo "$PINS" | while read -r engine repo revision path checksum; do
    [ -n "$engine" ] || continue
    case " $WANTED " in *" $engine "*) ;; *) continue ;; esac
    out="$DEST/$engine/$(basename "$path")"
    if [ -f "$out" ] && [ "$(sha "$out")" = "$checksum" ]; then
        continue
    fi
    mkdir -p "$DEST/$engine"
    echo "fetching $engine: $path"
    curl -sfL --retry 3 -o "$out.part" "https://huggingface.co/$repo/resolve/$revision/$path"
    if [ "$(sha "$out.part")" != "$checksum" ]; then
        rm -f "$out.part"
        echo "checksum mismatch: $repo $path" >&2
        exit 1
    fi
    mv "$out.part" "$out"
done

# onnxruntime-web's single-threaded SIMD wasm (no cross-origin isolation needed).
ORT="$ROOT/node_modules/onnxruntime-web/dist"
[ -d "$ORT" ] || { echo "onnxruntime-web isn't installed: run npm install" >&2; exit 1; }
mkdir -p "$DEST/ort"
cp "$ORT/ort-wasm-simd-threaded.wasm" "$ORT/ort-wasm-simd-threaded.mjs" "$DEST/ort/"
echo "speech engines in $DEST: $WANTED"
