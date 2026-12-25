import type { EngineInfo } from "./core/Registry";
import { RemoteEngine } from "./EngineWorker";
import type { KittenOpening } from "./kitten.worker";
import type { KittenSettings } from "./KittenEngine";

/** A Kitten TTS 2 engine in a worker of its own, started when it's first needed. */
export function kittenInWorker(info: EngineInfo, base: string, settings: KittenSettings): RemoteEngine {
  return new RemoteEngine(info, (failed) => {
    const worker = new Worker(new URL("./kitten.worker.ts", import.meta.url), { type: "module" });
    worker.onerror = (event) => {
      worker.terminate();
      failed(event.message || "the voice's worker couldn't start");
    };
    worker.postMessage({ info, base, settings } satisfies KittenOpening);
    return worker;
  });
}
