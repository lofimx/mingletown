import type { DeviceKind, DeviceList } from "./DeviceList";

/** Video capture size for call tiles: small, since every peer receives it. */
export const VIDEO_CONSTRAINTS: MediaTrackConstraints = { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15 } };

/** Mic processing that every call app turns on. */
export const AUDIO_CONSTRAINTS: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };

type Choices = Readonly<Record<DeviceKind, string | null>>;

/**
 * The user's chosen devices. null for a kind means "System default".
 * Immutable; serialisable for localStorage.
 */
export class DeviceSelection {
  private constructor(private readonly choices: Choices) {}

  static systemDefault(): DeviceSelection {
    return new DeviceSelection({ audioinput: null, audiooutput: null, videoinput: null });
  }

  /** Parses stored JSON, ignoring anything malformed. */
  static parse(json: string | null): DeviceSelection {
    const base = DeviceSelection.systemDefault();
    if (!json) return base;
    try {
      const raw = JSON.parse(json) as Record<string, unknown>;
      let sel = base;
      for (const kind of ["audioinput", "audiooutput", "videoinput"] as const) {
        if (typeof raw[kind] === "string" && raw[kind]) sel = sel.with(kind, raw[kind] as string);
      }
      return sel;
    } catch {
      return base;
    }
  }

  get(kind: DeviceKind): string | null {
    return this.choices[kind];
  }

  with(kind: DeviceKind, id: string | null): DeviceSelection {
    if (this.choices[kind] === id) return this;
    return new DeviceSelection({ ...this.choices, [kind]: id });
  }

  /** Falls back to System default for any chosen device that's no longer present. */
  resolve(available: DeviceList): DeviceSelection {
    let sel: DeviceSelection = this;
    for (const kind of ["audioinput", "audiooutput", "videoinput"] as const) {
      const id = sel.get(kind);
      if (id !== null && !available.includes(kind, id)) sel = sel.with(kind, null);
    }
    return sel;
  }

  /** getUserMedia constraints for the given kind ("audioinput" or "videoinput"). */
  trackConstraints(kind: "audioinput" | "videoinput"): MediaTrackConstraints {
    const base = kind === "audioinput" ? AUDIO_CONSTRAINTS : VIDEO_CONSTRAINTS;
    const id = this.get(kind);
    return id ? { ...base, deviceId: { exact: id } } : { ...base };
  }

  equals(other: DeviceSelection): boolean {
    return this.serialize() === other.serialize();
  }

  serialize(): string {
    return JSON.stringify(this.choices);
  }
}
