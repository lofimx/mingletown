import {
  BufferGeometry, DataTexture, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, NearestFilter,
  RepeatWrapping, SRGBColorSpace, type Material,
} from "three";
import type { Graphics, Image } from "../core/Graphics";
import { LOWER_UNPEGGED, UPPER_UNPEGGED, type Level, type Line, type Side } from "../core/Level";
import type { SectorShapes } from "../core/SectorShapes";
import type { Specials } from "../core/Specials";

const SKY = "F_SKY1";

/** A drawable image as a three.js texture: crisp pixels, repeating. */
export function textureOf(image: Image): DataTexture {
  const texture = new DataTexture(image.rgba, image.width, image.height);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Doom's sector light (0..255) as a brightness, with "fake contrast": walls running east-west darker, north-south lighter. */
function brightness(light: number, contrast = 0): number {
  return Math.max(0.08, Math.min(1, (light + contrast) / 255));
}

/** Geometry being collected for one texture: positions, uvs, colours. */
class Batch {
  readonly positions: number[] = [];
  readonly uvs: number[] = [];
  readonly colors: number[] = [];

  vertex(x: number, y: number, z: number, u: number, v: number, light: number): void {
    this.positions.push(x, y, z);
    this.uvs.push(u, v);
    this.colors.push(light, light, light);
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    g.setAttribute("uv", new Float32BufferAttribute(this.uvs, 2));
    g.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    return g;
  }
}

/**
 * A level as three.js meshes, in Doom's own units: x east, y up, z = -(map y).
 * Walls are grouped by texture; floors and ceilings by flat. Sectors that
 * move (doors, lifts) and the walls around them are kept apart and redrawn
 * as they move (#update).
 */
export class LevelMesh {
  readonly group = new Group();
  private readonly materials = new Map<string, Material | null>();
  private readonly dynamicWalls = new Map<number, Mesh[]>(); // line index => its meshes
  private readonly dynamicFlats = new Map<number, Mesh[]>(); // sector => floor and ceiling meshes
  private readonly movable: Set<number>;

  constructor(private readonly level: Level, private readonly shapes: SectorShapes, private readonly graphics: Graphics, private readonly heights: Specials) {
    this.movable = heights.movable();
    const walls = new Map<string, Batch>();
    level.lines.forEach((line, i) => {
      if (this.isDynamic(line)) this.dynamicWalls.set(i, this.lineMeshes(line));
      else this.addLine(line, walls);
    });
    for (const [name, batch] of walls) this.addMesh(name, batch, true);

    const flats = new Map<string, Batch>();
    level.sectors.forEach((sector, s) => {
      if (this.movable.has(s)) {
        this.dynamicFlats.set(s, this.flatMeshes(s));
        return;
      }
      this.addFlat(s, this.heights.floor[s], sector.floorFlat, flats);
      if (sector.ceilingFlat !== SKY) this.addFlat(s, this.heights.ceiling[s], sector.ceilingFlat, flats);
    });
    for (const [name, batch] of flats) this.addMesh(name, batch, false);
  }

  /** Redraws the sectors that moved (Specials#changed) and the walls around them. */
  update(changed: ReadonlySet<number>): void {
    if (changed.size === 0) return;
    for (const s of changed) {
      for (const mesh of this.dynamicFlats.get(s) ?? []) this.remove(mesh);
      this.dynamicFlats.set(s, this.flatMeshes(s));
    }
    this.level.lines.forEach((line, i) => {
      if (!this.dynamicWalls.has(i)) return;
      if (!changed.has(this.level.frontSector(line)) && !changed.has(this.level.backSector(line))) return;
      for (const mesh of this.dynamicWalls.get(i)!) this.remove(mesh);
      this.dynamicWalls.set(i, this.lineMeshes(line));
    });
  }

  private isDynamic(line: Line): boolean {
    return this.movable.has(this.level.frontSector(line)) || this.movable.has(this.level.backSector(line));
  }

  private lineMeshes(line: Line): Mesh[] {
    const batches = new Map<string, Batch>();
    this.addLine(line, batches);
    return [...batches].flatMap(([name, batch]) => this.addMesh(name, batch, true) ?? []);
  }

  private flatMeshes(s: number): Mesh[] {
    const batches = new Map<string, Batch>();
    const sector = this.level.sectors[s];
    this.addFlat(s, this.heights.floor[s], sector.floorFlat, batches, "floor");
    if (sector.ceilingFlat !== SKY) this.addFlat(s, this.heights.ceiling[s], sector.ceilingFlat, batches, "ceiling");
    return [...batches].flatMap(([name, batch]) => this.addMesh(name.split("|")[0], batch, false) ?? []);
  }

  private remove(mesh: Mesh): void {
    this.group.remove(mesh);
    mesh.geometry.dispose();
  }

  private addMesh(name: string, batch: Batch, wall: boolean): Mesh | null {
    const material = this.material(name, wall);
    if (!material || batch.positions.length === 0) return null;
    const mesh = new Mesh(batch.geometry(), material);
    this.group.add(mesh);
    return mesh;
  }

  private material(name: string, wall: boolean): Material | null {
    const key = `${wall ? "T" : "F"}:${name}`;
    if (!this.materials.has(key)) {
      const image = wall ? this.graphics.texture(name) : this.graphics.flat(name);
      this.materials.set(key, image ? new MeshBasicMaterial({ map: textureOf(image), vertexColors: true, side: DoubleSide, alphaTest: 0.5 }) : null);
    }
    return this.materials.get(key)!;
  }

  private addFlat(s: number, height: number, flat: string, batches: Map<string, Batch>, part = ""): void {
    const tris = this.shapes.triangles[s];
    const key = part ? `${flat}|${part}` : flat;
    const batch = batches.get(key) ?? batches.set(key, new Batch()).get(key)!;
    const light = brightness(this.level.sectors[s].light);
    for (let i = 0; i < tris.length; i += 2) batch.vertex(tris[i], height, -tris[i + 1], tris[i] / 64, -tris[i + 1] / 64, light);
  }

  /** A line's visible wall parts, from each side that has one. */
  private addLine(line: Line, batches: Map<string, Batch>): void {
    const a = this.level.vertexes[line.from];
    const b = this.level.vertexes[line.to];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const contrast = a.y === b.y ? -16 : a.x === b.x ? 16 : 0;
    const front = this.level.sides[line.front];
    const back = line.back >= 0 ? this.level.sides[line.back] : null;
    const quad = (side: Side, flip: boolean, texture: string, bottom: number, top: number, textureTop: number, light: number) => {
      if (texture === "-" || top <= bottom) return;
      const image = this.graphics.texture(texture);
      if (!image) return;
      const batch = batches.get(texture) ?? batches.set(texture, new Batch()).get(texture)!;
      const [p, q] = flip ? [b, a] : [a, b];
      const u0 = side.xOffset / image.width;
      const u1 = (side.xOffset + length) / image.width;
      const v = (h: number) => (textureTop - h + side.yOffset) / image.height;
      const l = brightness(light, contrast);
      batch.vertex(p.x, bottom, -p.y, u0, v(bottom), l);
      batch.vertex(q.x, bottom, -q.y, u1, v(bottom), l);
      batch.vertex(q.x, top, -q.y, u1, v(top), l);
      batch.vertex(p.x, bottom, -p.y, u0, v(bottom), l);
      batch.vertex(q.x, top, -q.y, u1, v(top), l);
      batch.vertex(p.x, top, -p.y, u0, v(top), l);
    };
    const fs = front.sector;
    const floor = this.heights.floor;
    const ceiling = this.heights.ceiling;
    const light = this.level.sectors[fs].light;
    if (!back) {
      const height = this.graphics.texture(front.middle)?.height ?? 128;
      const top = line.flags & LOWER_UNPEGGED ? floor[fs] + height : ceiling[fs];
      quad(front, false, front.middle, floor[fs], ceiling[fs], top, light);
      return;
    }
    const sides: [Side, number, number, boolean][] = [[front, fs, back.sector, false], [back, back.sector, fs, true]];
    for (const [side, s, o, flip] of sides) {
      const l = this.level.sectors[s].light;
      const skyAbove = this.level.sectors[s].ceilingFlat === SKY && this.level.sectors[o].ceilingFlat === SKY;
      if (ceiling[o] < ceiling[s] && !skyAbove) {
        const height = this.graphics.texture(side.upper)?.height ?? 128;
        quad(side, flip, side.upper, ceiling[o], ceiling[s], line.flags & UPPER_UNPEGGED ? ceiling[s] : ceiling[o] + height, l);
      }
      if (floor[o] > floor[s]) {
        quad(side, flip, side.lower, floor[s], floor[o], line.flags & LOWER_UNPEGGED ? ceiling[s] : floor[o], l);
      }
      if (side.middle !== "-") { // a see-through middle (a grate, a window): one texture tall, no tiling
        const height = this.graphics.texture(side.middle)?.height ?? 0;
        const low = Math.max(floor[s], floor[o]);
        const high = Math.min(ceiling[s], ceiling[o]);
        const top = line.flags & LOWER_UNPEGGED ? low + height : high;
        quad(side, flip, side.middle, Math.max(low, top - height), Math.min(high, top), top, l);
      }
    }
  }
}
