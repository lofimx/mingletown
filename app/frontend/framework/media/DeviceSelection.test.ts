import { describe, expect, it } from "vitest";
import { DeviceList } from "./DeviceList";
import { AUDIO_CONSTRAINTS, DeviceSelection, VIDEO_CONSTRAINTS } from "./DeviceSelection";

const list = DeviceList.from([
  { deviceId: "mic-1", kind: "audioinput", label: "Mic" },
  { deviceId: "cam-1", kind: "videoinput", label: "Cam" },
  { deviceId: "spk-1", kind: "audiooutput", label: "Speaker" },
]);

describe("DeviceSelection", () => {
  it("defaults to the system devices", () => {
    const sel = DeviceSelection.systemDefault();
    expect(sel.get("audioinput")).toBeNull();
    expect(sel.get("audiooutput")).toBeNull();
    expect(sel.get("videoinput")).toBeNull();
  });

  it("is immutable", () => {
    const a = DeviceSelection.systemDefault();
    const b = a.with("videoinput", "cam-1");
    expect(a.get("videoinput")).toBeNull();
    expect(b.get("videoinput")).toBe("cam-1");
  });

  it("round-trips through storage", () => {
    const sel = DeviceSelection.systemDefault().with("audioinput", "mic-1").with("audiooutput", "spk-1");
    expect(DeviceSelection.parse(sel.serialize()).equals(sel)).toBe(true);
  });

  it("ignores malformed stored data", () => {
    expect(DeviceSelection.parse("{not json").equals(DeviceSelection.systemDefault())).toBe(true);
    expect(DeviceSelection.parse('{"videoinput": 42}').get("videoinput")).toBeNull();
    expect(DeviceSelection.parse(null).get("audioinput")).toBeNull();
  });

  it("falls back to System default when a chosen device disappears", () => {
    const sel = DeviceSelection.systemDefault().with("audioinput", "unplugged-headset").with("videoinput", "cam-1");
    const resolved = sel.resolve(list);
    expect(resolved.get("audioinput")).toBeNull();
    expect(resolved.get("videoinput")).toBe("cam-1");
  });

  it("builds getUserMedia constraints: exact device when chosen, none for System default", () => {
    const sel = DeviceSelection.systemDefault().with("videoinput", "cam-1");
    expect(sel.trackConstraints("videoinput")).toEqual({ ...VIDEO_CONSTRAINTS, deviceId: { exact: "cam-1" } });
    expect(sel.trackConstraints("audioinput")).toEqual(AUDIO_CONSTRAINTS);
    expect(sel.trackConstraints("audioinput")).not.toHaveProperty("deviceId");
  });
});
