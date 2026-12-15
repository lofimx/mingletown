import { DeviceSelection } from "./DeviceSelection";

const DEVICES_KEY = "mt:devices";
const JOIN_KEY = "mt:join";

/** What the user chose at the pre-join check, kept for this browser session. */
export interface JoinChoice {
  readonly mic: boolean;
  readonly camera: boolean;
}

/**
 * Device choices persist per browser (localStorage: device ids only mean
 * something on the browser that produced them). The pre-join choice lasts for
 * the browser session (sessionStorage), so walking through a portal doesn't
 * ask again. Storage can be unavailable (private mode), so every access is guarded.
 */
export class DevicePreferences {
  loadSelection(): DeviceSelection {
    return DeviceSelection.parse(read(localStorage, DEVICES_KEY));
  }

  saveSelection(selection: DeviceSelection): void {
    write(localStorage, DEVICES_KEY, selection.serialize());
  }

  loadJoinChoice(): JoinChoice | null {
    try {
      const raw = JSON.parse(read(sessionStorage, JOIN_KEY) ?? "null") as Partial<JoinChoice> | null;
      return raw && typeof raw.mic === "boolean" && typeof raw.camera === "boolean" ? { mic: raw.mic, camera: raw.camera } : null;
    } catch {
      return null;
    }
  }

  saveJoinChoice(choice: JoinChoice): void {
    write(sessionStorage, JOIN_KEY, JSON.stringify(choice));
  }
}

function read(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function write(storage: Storage, key: string, value: string): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Storage unavailable: preferences just won't persist.
  }
}
