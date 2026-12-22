import {
  AmbientLight, AnimationClip, AnimationMixer, Color, LoopOnce, DirectionalLight, Group, HemisphereLight, Object3D, OrthographicCamera,
  PCFSoftShadowMap, Plane, Raycaster, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from "three";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import type { MapData } from "../core/MapData";
import type { ModelLibrary } from "./ModelLibrary";
import type { Vec2 } from "../../framework/grid/types";

const VIEW_HEIGHT = 9; // world units visible vertically at zoom 1
const CAMERA_OFFSET = new Vector3(10, 10, 10); // isometric: camera at (+d,+d,+d)
const FOLLOW_RATE = 6;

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

/** Three.js scene, fixed isometric orthographic camera, lights and labels. */
export class WorldView {
  readonly scene = new Scene();
  private readonly camera: OrthographicCamera;
  private readonly renderer: WebGLRenderer;
  private readonly labels = new CSS2DRenderer();
  private readonly focus = new Vector3();
  private readonly raycaster = new Raycaster();
  private readonly groundPlane = new Plane(new Vector3(0, 1, 0), 0);
  private zoom = 1;
  private lids = new Map<string, Lid>();
  private idlers: AnimationMixer[] = [];

  constructor(private readonly container: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: true });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.domElement.className = "km-canvas";
    this.labels.domElement.className = "km-labels";
    container.prepend(this.renderer.domElement, this.labels.domElement);

    this.scene.background = new Color("#9fd3e8");
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    this.addLights();
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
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

  /** A clickable label floating over a ground cell (e.g. a portal's destination). Remove it with `remove`. */
  addLabel(element: HTMLElement, at: Vec2, height = 1.3): Object3D {
    const label = new CSS2DObject(element);
    label.position.set(at.x, height, at.z);
    this.scene.add(label);
    return label;
  }

  add(object: Object3D): void {
    this.scene.add(object);
  }

  remove(object: Object3D): void {
    this.scene.remove(object);
    if (object instanceof CSS2DObject) object.element.remove();
  }

  /** Where the camera is centred on the ground. */
  get focusPoint(): Vec2 {
    return { x: this.focus.x, z: this.focus.z };
  }

  /** Moves the camera so the ground point under one screen position ends up under another (drag to pan). */
  panScreen(fromX: number, fromY: number, toX: number, toY: number): void {
    const a = this.groundAt(fromX, fromY);
    const b = this.groundAt(toX, toY);
    if (!a || !b) return;
    this.follow({ x: this.focus.x + (a.x - b.x), z: this.focus.z + (a.z - b.z) }, 0, true);
  }

  /** Zooms by a continuous factor (pinch), within the same limits as the wheel. */
  zoomByFactor(factor: number): void {
    this.zoom = Math.min(3, Math.max(0.5, this.zoom * factor));
    this.resize();
  }

  /** Smoothly keeps the camera centred on a ground position. */
  follow(target: Vec2, dt: number, snap = false): void {
    const k = snap ? 1 : Math.min(1, FOLLOW_RATE * dt);
    this.focus.x += (target.x - this.focus.x) * k;
    this.focus.z += (target.z - this.focus.z) * k;
    this.camera.position.copy(this.focus).add(CAMERA_OFFSET);
    this.camera.lookAt(this.focus);
  }

  zoomBy(steps: number): void {
    this.zoom = Math.min(3, Math.max(0.5, this.zoom * Math.pow(1.25, steps)));
    this.resize();
  }

  /** Ground position under a screen point, or null if the ray misses the ground. */
  groundAt(clientX: number, clientY: number): Vec2 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, new Vector3());
    return hit ? { x: hit.x, z: hit.z } : null;
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  }

  private resize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const half = VIEW_HEIGHT / this.zoom / 2;
    const aspect = w / h;
    this.camera.left = -half * aspect;
    this.camera.right = half * aspect;
    this.camera.top = half;
    this.camera.bottom = -half;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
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
