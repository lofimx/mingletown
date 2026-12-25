import { AmbientLight, AnimationClip, AnimationMixer, LoopOnce, DirectionalLight, Group, HemisphereLight, Object3D } from "three";
import type { MapData } from "../core/MapData";
import type { ModelLibrary } from "../../framework/three/ModelLibrary";
import { IsoView } from "../../framework/three/IsoView";

/** A map object with open and close animations (Kenney Mini's chest). */
interface Lid {
  readonly mixer: AnimationMixer;
  readonly open: AnimationClip;
  readonly close: AnimationClip | undefined;
  isOpen: boolean;
}

interface BuiltMap {
  readonly group: Group;
  readonly lids: Map<string, Lid>;
  /** Map objects that idle (the shop's shopkeeper): their "idle" clip, looping. */
  readonly idlers: AnimationMixer[];
}

/** Kenney Mini's world: the iso view (framework/three), its sky and sun, and a map's models with their animations. */
export class WorldView extends IsoView {
  private lids = new Map<string, Lid>();
  private idlers: AnimationMixer[] = [];

  constructor(container: HTMLElement) {
    super(container, { prefix: "km", background: "#9fd3e8" });
    this.addLights();
  }

  async addMap(map: MapData, library: ModelLibrary): Promise<void> {
    const built = await buildMap(map, library);
    this.lids = built.lids;
    this.idlers = built.idlers;
    this.scene.add(built.group);
  }

  /** Swaps in an edited map (loads the new one first, so there's no blank frame). */
  async replaceMap(map: MapData, library: ModelLibrary): Promise<void> {
    const next = await buildMap(map, library);
    const old = this.scene.getObjectByName("map");
    if (old) this.scene.remove(old);
    this.lids = next.lids;
    this.idlers = next.idlers;
    this.scene.add(next.group);
  }

  /**
   * Opens or closes the object on cell x, z if it has open and close
   * animations; with reduced motion it snaps to the end.
   */
  setOpen(x: number, z: number, open: boolean, still: boolean): void {
    const lid = this.lids.get(`${x},${z}`);
    if (!lid || lid.isOpen === open) return;
    lid.isOpen = open;
    lid.mixer.stopAllAction();
    const clip = open ? lid.open : lid.close;
    if (!clip) return;
    const action = lid.mixer.clipAction(clip);
    action.setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    action.reset().play();
    if (still) lid.mixer.update(clip.duration);
  }

  /** Advances the map's own animations (lids opening; shopkeepers idling, unless +still+: reduced motion). */
  update(dt: number, still = false): void {
    for (const lid of this.lids.values()) lid.mixer.update(dt);
    if (!still) for (const idler of this.idlers) idler.update(dt);
  }

  private addLights(): void {
    this.scene.add(new HemisphereLight("#ffffff", "#8a9a7a", 1.6));
    this.scene.add(new AmbientLight("#ffffff", 0.4));
    const sun = new DirectionalLight("#fff6e0", 2.2);
    sun.position.set(8, 14, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 });
    sun.target.position.set(10, 0, 7);
    this.scene.add(sun, sun.target);
  }
}

async function buildMap(map: MapData, library: ModelLibrary): Promise<BuiltMap> {
  await library.preload(map.modelKeys());
  const group = new Group();
  group.name = "map";
  const lids = new Map<string, Lid>();
  const idlers: AnimationMixer[] = [];
  for (const p of map.ground) {
    const { object } = await library.instance(`${p.pack}/${p.model}`);
    placeAt(object, p);
    group.add(object);
  }
  for (const p of map.objects) {
    const { object, animations } = await library.instance(`${p.pack}/${p.model}`);
    placeAt(object, p);
    group.add(object);
    const open = animations.find((a) => a.name === "open");
    if (open) lids.set(`${p.x},${p.z}`, { mixer: new AnimationMixer(object), open, close: animations.find((a) => a.name === "close"), isOpen: false });
    const idle = animations.find((a) => a.name === "idle");
    if (idle) {
      const mixer = new AnimationMixer(object);
      mixer.clipAction(idle).play();
      mixer.update(0); // posed (not a T-pose) even when still
      idlers.push(mixer);
    }
  }
  return { group, lids, idlers };
}

/** Puts a model on a cell, turned by quarter turns. */
export function placeAt(object: Object3D, p: { x: number; z: number; rot: number }): void {
  object.position.set(p.x, 0, p.z);
  object.rotation.y = (p.rot * Math.PI) / 2;
}
