import { describe, expect, it } from "vitest";
import { Draft } from "./Draft";

const map = { toMapData: () => ({ width: 4 }) };
const settings = { name: "Hall", videoMode: "room" as const, capacity: null };

describe("Draft", () => {
  it("stays the same object when nothing changes, so History can compare by reference", () => {
    const draft = new Draft(map, settings);
    expect(draft.withMap(map)).toBe(draft);
    expect(draft.withSettings({ ...settings })).toBe(draft);
    expect(draft.withSettings({ ...settings, capacity: 5 })).not.toBe(draft);
  });

  it("sends the map and its settings, with a blank capacity for no limit", () => {
    expect(new Draft(map, settings).toRequest()).toEqual({ map_data: { width: 4 }, map: { name: "Hall", video_mode: "room", capacity: "" } });
  });
});
