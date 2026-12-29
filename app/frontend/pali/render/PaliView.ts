import { AmbientLight, AnimationMixer, DirectionalLight, Group, HemisphereLight, type Object3D } from "three";
import { IsoView } from "../../framework/three/IsoView";
import type { ModelLibrary } from "../../framework/three/ModelLibrary";
import { scatterAt } from "../core/GroundScatter";
import { LEVEL, type EraKey, type MapData, type ObjectPlacement, type Placement } from "../core/MapData";
import type { Vec2 } from "../../framework/grid/types";

/** The sky and light of each era: a warm Gangetic haze, clear Himalayan air, and the dream realm's long pink dusk. */
const SKY: Record<EraKey, { background: string; sun: string; ground: string }> = {
  ancient: { background: "#EBD9B0", sun: "#FFE9C4", ground: "#9A8A5E" },
  modern: { background: "#CFE3F2", sun: "#FFFFFF", ground: "#7F9A7A" },
  dream: { background: "#E3D3F0", sun: "#FFE3EE", ground: "#8C86B8" },
};

/** Models with nothing to draw: "block" fills the rest of a big building's cells; an "npc" or a "monster" is drawn as a Figure. */
const UNDRAWN = new Set(["block", "npc", "monster"]);

const SWING = 1.6; // seconds for a drawbridge to come down

/** How what bars the way is drawn, from closed (0) to open (1), by its model. */
const WHEN_OPEN: Readonly<Record<string, (object: Object3D) => (open: number) => void>> = {
  drawbridge: (object) => { // it lies on the ground from its hinge, half a cell behind its own middle
    const hinge = new Group();
    hinge.position.set(object.position.x, object.position.y, object.position.z - 0.5);
    object.position.set(0, 0, 0.5);
    hinge.add(object);
    return (open) => { hinge.rotation.x = ((open - 1) * Math.PI) / 2; };
  },
  "hollow-wall": (object) => (open) => { object.visible = open < 1; },
  "fireman-pole": (object) => (open) => { object.visible = open === 1; },
};

/** Pali's world: the iso view (framework/three), its era's light, and a map's models. */
export class PaliView extends IsoView {
  /** The roofs of halls you can walk into, by their anchor cell ("x,z"). */
  private readonly roofs = new Map<string, Object3D>();
  /** Every placed object, by cell ("x,z"; the top one), to show or hide. */
  private readonly objects = new Map<string, Object3D>();
  /** Which object of each cell that is, by its place in the map: the last one is on top. */
  private readonly tops = new Map<string, number>();
  /** What bars the way, by the bar's name: how each is drawn open or closed (WHEN_OPEN). */
  private readonly bars = new Map<string, ((open: number) => void)[]>();
  private readonly swings = new Map<string, { at: number; to: number }>();
  private map: MapData | null = null;
  /** Objects that move on their own (an animal grazing: a graze or idle clip), with their mixers. */
  private readonly living: AnimationMixer[] = [];

  constructor(container: HTMLElement, era: EraKey) {
    super(container, { prefix: "pl", background: SKY[era].background });
    const sky = SKY[era];
    this.scene.add(new HemisphereLight("#ffffff", sky.ground, 1.5));
    this.scene.add(new AmbientLight("#ffffff", 0.35));
    const sun = new DirectionalLight(sky.sun, 2.2);
    sun.position.set(8, 14, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18 });
    sun.target.position.set(12, 0, 9);
    this.scene.add(sun, sun.target);
  }

  /** Places every ground tile and object of the map, each model loaded once. A model that fails to load is left out. */
  async addMap(map: MapData, library: ModelLibrary): Promise<void> {
    this.map = map;
    const group = new Group();
    group.name = "map";
    const placed: (Placement | ObjectPlacement)[] = [...map.ground, ...map.objects].filter((p) => !UNDRAWN.has(p.model));
    await library.preload([...new Set(placed.map((p) => p.model))]).catch(() => undefined);
    await Promise.all(placed.map(async (p) => {
      try {
        const { object, animations } = await library.instance(p.model);
        object.position.set(p.x, (p.level ?? 0) * LEVEL, p.z);
        object.rotation.y = (p.rot * Math.PI) / 2;
        const roof = object.getObjectByName("roof");
        if (roof) this.roofs.set(`${p.x},${p.z}`, roof);
        const scatter = object.getObjectByName("scatter");
        if (scatter) {
          const { shown, turn } = scatterAt(p.x, p.z);
          scatter.visible = shown;
          scatter.rotation.y = turn;
        }
        if ("blocks" in p) { // objects, not ground tiles
          const cell = `${p.x},${p.z}`, order = placed.indexOf(p);
          if (order >= (this.tops.get(cell) ?? -1)) {
            this.tops.set(cell, order);
            this.objects.set(cell, object);
          }
          if (p.bar) {
            const pose = WHEN_OPEN[p.model]?.(object);
            if (pose) this.bars.set(p.bar, [...(this.bars.get(p.bar) ?? []), pose]);
            pose?.(0);
          }
        }
        const life = animations.find((a) => a.name === "graze") ?? animations.find((a) => a.name === "idle");
        if (life) {
          const mixer = new AnimationMixer(object);
          mixer.clipAction(life).play();
          this.living.push(mixer);
        }
        group.add(object.parent ?? object);
      } catch (error) {
        console.warn(`Pali: no model ${p.model}`, error);
      }
    }));
    this.scene.add(group);
  }

  /** Shows or hides the object on a cell (something taken: it's in your bag, or following you). */
  setObjectShown(x: number, z: number, shown: boolean): void {
    const object = this.objects.get(`${x},${z}`);
    if (object) object.visible = shown;
  }

  /** Opens the bar +name+, or closes it: at once if +still+. */
  setBar(name: string, open: boolean, still: boolean): void {
    const to = open ? 1 : 0;
    const at = still ? to : this.swings.get(name)?.at ?? 1 - to;
    this.swings.set(name, { at, to });
    for (const pose of this.bars.get(name) ?? []) pose(at);
  }

  /** Slides the object on a cell (+from+) sideways, to stand at +x+: a library ladder on its rail. */
  slideTo(from: Vec2, x: number): void {
    const object = this.objects.get(`${from.x},${from.z}`);
    if (object) object.position.x = x;
  }

  /** What's under a screen point: the top of something you can stand on, if it's there, else the ground. */
  override groundAt(clientX: number, clientY: number): Vec2 | null {
    for (const height of this.map?.heights ?? []) {
      const at = super.groundAt(clientX, clientY, height);
      if (at && this.map!.heightAt(at) === height) return at;
    }
    return super.groundAt(clientX, clientY);
  }

  /** Each frame: what moves on its own moves (still under reduced motion). */
  tick(dt: number, still: boolean): void {
    for (const [name, { at, to }] of this.swings) {
      const next = at < to ? Math.min(to, at + dt / SWING) : Math.max(to, at - dt / SWING);
      if (next === to) this.swings.delete(name);
      else this.swings.set(name, { at: next, to });
      for (const pose of this.bars.get(name) ?? []) pose(next);
    }
    if (still) return;
    for (const mixer of this.living) mixer.update(dt);
  }

  /** Cuts away the roof of the hall anchored at this cell, so you can see inside; every other roof is put back. */
  openRoof(anchor: { x: number; z: number } | undefined): void {
    const open = anchor && `${anchor.x},${anchor.z}`;
    for (const [key, roof] of this.roofs) roof.visible = key !== open;
  }
}
