import { CloudTtsEngine } from "../speech/CloudTtsEngine";
import type { KittenSettings } from "../speech/KittenEngine";
import { kittenInWorker } from "../speech/kittenWorker";
import { KokoroEngine, type KokoroSettings } from "../speech/KokoroEngine";
import { fetchFile } from "../speech/files";
import { loadOrt } from "../speech/onnx";
import { PiperEngine, type PiperSettings } from "../speech/PiperEngine";
import type { TtsEngine } from "../speech/types";
import { WebSpeechEngine } from "../speech/WebSpeechEngine";
import { browserInfo, cloudInfo, type CloudModels, type LabConfig } from "./config";

/** Every TTS engine the lab can try, browser ones first. */
export function ttsEngines(config: LabConfig, models: CloudModels, csrf: string): TtsEngine[] {
  const browser = config.browser.map((e): TtsEngine => {
    const info = browserInfo(e, WebSpeechEngine.available());
    switch (e.kind) {
      case "kitten": return kittenInWorker(info, e.url, e.settings as unknown as KittenSettings);
      case "kokoro": return new KokoroEngine(info, e.url, e.settings as unknown as KokoroSettings, loadOrt, fetchFile);
      case "piper": return new PiperEngine(info, e.url, e.settings as unknown as PiperSettings, loadOrt, fetchFile);
      case "web_speech": return new WebSpeechEngine(info);
    }
  });
  const cloud = models.tts.map((m) => new CloudTtsEngine(cloudInfo(m, config.cloud), m, config.urls.speeches, csrf));
  return [...browser, ...cloud];
}
