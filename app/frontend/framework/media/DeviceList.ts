/** The device kinds a call uses, matching MediaDeviceInfo.kind. */
export type DeviceKind = "audioinput" | "audiooutput" | "videoinput";

export const DEVICE_KINDS: readonly DeviceKind[] = ["audioinput", "audiooutput", "videoinput"];

/** The subset of MediaDeviceInfo we rely on (easy to construct in tests). */
export interface DeviceInfo {
  readonly deviceId: string;
  readonly kind: string;
  readonly label: string;
  readonly groupId?: string;
}

/** One entry in a device picker. id null means "System default". */
export interface DeviceOption {
  readonly id: string | null;
  readonly label: string;
}

const KIND_NOUN: Record<DeviceKind, string> = {
  audioinput: "Microphone",
  audiooutput: "Speaker",
  videoinput: "Camera",
};

// Chrome lists pseudo-devices that alias real ones; "System default" covers them.
const PSEUDO_IDS = new Set(["default", "communications", ""]);

/**
 * Picker options per kind, built from enumerateDevices(). "System default" is
 * always first. Labels are empty until the user grants permission, so unnamed
 * devices get numbered fallbacks ("Camera 2").
 */
export class DeviceList {
  private constructor(
    private readonly byKind: ReadonlyMap<DeviceKind, readonly DeviceOption[]>,
    private readonly defaultGroups: ReadonlyMap<DeviceKind, string>,
  ) {}

  static from(devices: readonly DeviceInfo[]): DeviceList {
    const byKind = new Map<DeviceKind, DeviceOption[]>();
    for (const kind of DEVICE_KINDS) {
      const real = devices.filter((d) => d.kind === kind && !PSEUDO_IDS.has(d.deviceId));
      const options: DeviceOption[] = [{ id: null, label: "System default" }];
      real.forEach((d, i) => options.push({ id: d.deviceId, label: d.label || `${KIND_NOUN[kind]} ${i + 1}` }));
      byKind.set(kind, options);
    }
    const defaultGroups = new Map<DeviceKind, string>();
    for (const d of devices) {
      if (d.deviceId === "default" && d.groupId && DEVICE_KINDS.includes(d.kind as DeviceKind)) defaultGroups.set(d.kind as DeviceKind, d.groupId);
    }
    return new DeviceList(byKind, defaultGroups);
  }

  static empty(): DeviceList {
    return DeviceList.from([]);
  }

  options(kind: DeviceKind): readonly DeviceOption[] {
    return this.byKind.get(kind) ?? [];
  }

  /** True if the kind has at least one real device. */
  has(kind: DeviceKind): boolean {
    return this.options(kind).length > 1;
  }

  includes(kind: DeviceKind, id: string): boolean {
    return this.options(kind).some((o) => o.id === id);
  }

  /**
   * The physical device group the OS currently treats as default, where the
   * browser reports it (Chrome's "default" entry). Used to follow OS default
   * changes while "System default" is selected.
   */
  defaultGroupId(kind: DeviceKind): string | null {
    return this.defaultGroups.get(kind) ?? null;
  }

  /** Whether labels are known (i.e. permission was granted). */
  get labelled(): boolean {
    return DEVICE_KINDS.some((k) => this.options(k).slice(1).some((o) => !/^(Microphone|Speaker|Camera) \d+$/.test(o.label)));
  }
}
