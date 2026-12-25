import { serve, type Port } from "./EngineWorker";
import { fetchFile } from "./files";
import { KittenEngine, type KittenSettings } from "./KittenEngine";
import { loadOrt } from "./onnx";
import type { EngineInfo } from "./core/Registry";

export interface KittenOpening {
  info: EngineInfo;
  base: string;
  settings: KittenSettings;
}

// The first message says which Kitten to be (kittenWorker.ts); the rest are for it.
const port = globalThis as unknown as Port;
port.onmessage = ({ data }: MessageEvent<KittenOpening>) => serve(port, new KittenEngine(data.info, data.base, data.settings, loadOrt, fetchFile));
