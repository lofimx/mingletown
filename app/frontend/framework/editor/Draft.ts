/** A world's editable map: anything that can be turned back into map_data. */
export interface MapDataSource {
  toMapData(): Record<string, unknown>;
}

export type VideoMode = "explicit" | "room" | "proximity";

export interface Settings {
  readonly name: string;
  readonly videoMode: VideoMode;
  readonly capacity: number | null;
}

/** Everything Save sends: the map and its settings. Immutable, so History can hold it. */
export class Draft<M extends MapDataSource> {
  constructor(readonly map: M, readonly settings: Settings) {}

  withMap(map: M): Draft<M> {
    return map === this.map ? this : new Draft(map, this.settings);
  }

  withSettings(settings: Settings): Draft<M> {
    const s = this.settings;
    const same = s.name === settings.name && s.videoMode === settings.videoMode && s.capacity === settings.capacity;
    return same ? this : new Draft(this.map, { ...settings });
  }

  /** The PATCH body (without lock_version). */
  toRequest(): { map_data: Record<string, unknown>; map: { name: string; video_mode: VideoMode; capacity: number | "" } } {
    const { name, videoMode, capacity } = this.settings;
    return { map_data: this.map.toMapData(), map: { name, video_mode: videoMode, capacity: capacity ?? "" } };
  }
}
