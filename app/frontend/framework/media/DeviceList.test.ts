import { describe, expect, it } from "vitest";
import { DeviceList } from "./DeviceList";

const devices = [
  { deviceId: "default", kind: "audioinput", label: "Default - Built-in Mic", groupId: "g-builtin" },
  { deviceId: "mic-1", kind: "audioinput", label: "Built-in Mic" },
  { deviceId: "mic-2", kind: "audioinput", label: "USB Headset" },
  { deviceId: "communications", kind: "audiooutput", label: "Communications - Speakers" },
  { deviceId: "spk-1", kind: "audiooutput", label: "Speakers" },
  { deviceId: "cam-1", kind: "videoinput", label: "FaceTime HD" },
];

describe("DeviceList", () => {
  const list = DeviceList.from(devices);

  it("puts System default first for every kind", () => {
    expect(list.options("audioinput")[0]).toEqual({ id: null, label: "System default" });
    expect(list.options("videoinput")[0].id).toBeNull();
  });

  it("drops Chrome's default/communications pseudo-devices", () => {
    expect(list.options("audioinput").map((o) => o.id)).toEqual([null, "mic-1", "mic-2"]);
    expect(list.options("audiooutput").map((o) => o.id)).toEqual([null, "spk-1"]);
  });

  it("numbers unlabelled devices (before permission is granted)", () => {
    const unlabelled = DeviceList.from([
      { deviceId: "a", kind: "videoinput", label: "" },
      { deviceId: "b", kind: "videoinput", label: "" },
    ]);
    expect(unlabelled.options("videoinput").map((o) => o.label)).toEqual(["System default", "Camera 1", "Camera 2"]);
    expect(unlabelled.labelled).toBe(false);
    expect(list.labelled).toBe(true);
  });

  it("knows whether a kind has any real device", () => {
    expect(list.has("videoinput")).toBe(true);
    expect(DeviceList.from([]).has("videoinput")).toBe(false);
  });

  it("checks membership by id", () => {
    expect(list.includes("audioinput", "mic-2")).toBe(true);
    expect(list.includes("audioinput", "cam-1")).toBe(false);
  });

  it("reports the OS default device group where the browser exposes it", () => {
    expect(list.defaultGroupId("audioinput")).toBe("g-builtin");
    expect(list.defaultGroupId("videoinput")).toBeNull();
  });
});
