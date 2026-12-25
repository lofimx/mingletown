import { Group } from "three";
import type { ModelLibrary } from "../../../framework/three/ModelLibrary";
import { placeAt } from "../../render/WorldView";
import { cellKey, type Cell, type EditableMap } from "../core/EditableMap";

/**
 * The map's models, one Three.js group per cell, so an edit only rebuilds
 * the cells it changed. Stacked objects share the cell's position, exactly
 * as the game draws them.
 */
export class CellLayer {
  readonly root = new Group();
  private readonly cells = new Map<string, Group>();
  private readonly versions = new Map<string, number>();

  constructor(private readonly library: ModelLibrary) {
    this.root.name = "editor-cells";
  }

  /** Redraws what differs between `previous` and `next` (everything when there's no previous). */
  async sync(previous: EditableMap | null, next: EditableMap): Promise<void> {
    const cells = previous ? next.changedCells(previous) : everyCell(next);
    await Promise.all(cells.map((c) => this.rebuild(next, c)));
  }

  private async rebuild(map: EditableMap, { x, z }: Cell): Promise<void> {
    const key = cellKey(x, z);
    const version = (this.versions.get(key) ?? 0) + 1;
    this.versions.set(key, version);

    const group = new Group();
    const floor = map.floorAt(x, z);
    const placements = [...(floor ? [floor] : []), ...map.objectsAt(x, z)];
    const objects = await Promise.all(placements.map((p) => this.library.instance(`${p.pack}/${p.model}`)));
    if (this.versions.get(key) !== version) return; // a later edit to this cell won the race

    objects.forEach(({ object }, i) => {
      placeAt(object, { x, z, rot: placements[i].rot });
      group.add(object);
    });
    const old = this.cells.get(key);
    if (old) this.root.remove(old);
    this.cells.set(key, group);
    this.root.add(group);
  }
}

function everyCell(map: EditableMap): Cell[] {
  const cells: Cell[] = [];
  for (let x = 0; x < map.width; x++) for (let z = 0; z < map.height; z++) cells.push({ x, z });
  return cells;
}
