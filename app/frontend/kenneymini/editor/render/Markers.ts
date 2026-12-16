import {
  BufferGeometry, CircleGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineLoop, LineSegments,
  Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry,
} from "three";
import type { Cell } from "../core/EditableMap";

const ABOVE_FLOOR = 0.13;
const GRID_Y = 0.105;

/**
 * Editor overlays drawn on top of the map: the grid, the cell cursor
 * (keyboard and last tap), a fainter hover square and the spawn marker.
 * They ignore depth so models never hide them.
 */
export class Markers {
  readonly root = new Group();
  private grid: LineSegments | null = null;
  private readonly cursor: Group;
  private readonly hover: Group;
  private readonly spawn: Group;

  constructor() {
    this.root.name = "editor-markers";
    this.cursor = square("#ffd400", 0.28);
    this.hover = square("#ffffff", 0.14);
    this.hover.visible = false;
    this.spawn = spawnMarker();
    this.root.add(this.cursor, this.hover, this.spawn);
  }

  setSize(width: number, height: number): void {
    if (this.grid) {
      this.root.remove(this.grid);
      this.grid.geometry.dispose();
    }
    const points: number[] = [];
    for (let x = 0; x <= width; x++) points.push(x - 0.5, GRID_Y, -0.5, x - 0.5, GRID_Y, height - 0.5);
    for (let z = 0; z <= height; z++) points.push(-0.5, GRID_Y, z - 0.5, width - 0.5, GRID_Y, z - 0.5);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
    // Just above floor tiles, so it shows on floors but models hide it.
    this.grid = new LineSegments(geometry, new LineBasicMaterial({ color: "#1f2a30", transparent: true, opacity: 0.25 }));
    this.root.add(this.grid);
  }

  setCursor(cell: Cell): void {
    this.cursor.position.set(cell.x, ABOVE_FLOOR, cell.z);
  }

  setHover(cell: Cell | null): void {
    this.hover.visible = cell !== null;
    if (cell) this.hover.position.set(cell.x, ABOVE_FLOOR, cell.z);
  }

  setSpawn(cell: Cell): void {
    this.spawn.position.set(cell.x, ABOVE_FLOOR, cell.z);
  }
}

function onTop<T extends Mesh | LineLoop>(object: T): T {
  object.renderOrder = 10;
  (object.material as MeshBasicMaterial).depthTest = false;
  return object;
}

function square(color: string, fillOpacity: number): Group {
  const group = new Group();
  const fill = onTop(new Mesh(new PlaneGeometry(0.96, 0.96), new MeshBasicMaterial({ color, transparent: true, opacity: fillOpacity })));
  fill.rotation.x = -Math.PI / 2;
  const outline = new BufferGeometry();
  outline.setAttribute("position", new Float32BufferAttribute([-0.48, 0, -0.48, 0.48, 0, -0.48, 0.48, 0, 0.48, -0.48, 0, 0.48], 3));
  const line = onTop(new LineLoop(outline, new LineBasicMaterial({ color })));
  group.add(fill, line);
  return group;
}

function spawnMarker(): Group {
  const group = new Group();
  const disc = onTop(new Mesh(new CircleGeometry(0.3, 24), new MeshBasicMaterial({ color: "#2e9d5b", transparent: true, opacity: 0.55 })));
  const ring = onTop(new Mesh(new RingGeometry(0.32, 0.42, 32), new MeshBasicMaterial({ color: "#ffffff" })));
  disc.rotation.x = ring.rotation.x = -Math.PI / 2;
  group.add(disc, ring);
  return group;
}
