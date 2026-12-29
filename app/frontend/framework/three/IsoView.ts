import { Color, Object3D, OrthographicCamera, PCFSoftShadowMap, Plane, Raycaster, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } from "three";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import type { Vec2 } from "../grid/types";
import { followStep, frustum, zoomedBy, zoomedByFactor } from "./core/IsoCamera";

export interface IsoViewOptions {
  /** The world's CSS prefix: the canvas is "<prefix>-canvas" and the label layer "<prefix>-labels". */
  readonly prefix: string;
  readonly background: string;
  /** World units visible vertically at zoom 1. */
  readonly viewHeight?: number;
}

const CAMERA_OFFSET = new Vector3(10, 10, 10); // isometric: camera at (+d,+d,+d)
const FOLLOW_RATE = 6;

/**
 * A Three.js scene seen through a fixed isometric orthographic camera, with
 * CSS2D labels: following a point, wheel and pinch zoom, panning, and the
 * ground point under the pointer. Each world adds its own lights and map.
 */
export class IsoView {
  readonly scene = new Scene();
  protected readonly camera: OrthographicCamera;
  private readonly renderer: WebGLRenderer;
  private readonly labels = new CSS2DRenderer();
  private readonly focus = new Vector3();
  private readonly raycaster = new Raycaster();
  private readonly groundPlane = new Plane(new Vector3(0, 1, 0), 0);
  private readonly viewHeight: number;
  private zoom = 1;

  constructor(private readonly container: HTMLElement, options: IsoViewOptions) {
    this.viewHeight = options.viewHeight ?? 9;
    this.renderer = new WebGLRenderer({ antialias: true });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.domElement.className = `${options.prefix}-canvas`;
    this.labels.domElement.className = `${options.prefix}-labels`;
    container.prepend(this.renderer.domElement, this.labels.domElement);

    this.scene.background = new Color(options.background);
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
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

  /** Zooms by wheel notches (positive: closer). */
  zoomBy(steps: number): void {
    this.zoom = zoomedBy(this.zoom, steps);
    this.resize();
  }

  /** Zooms by a continuous factor (pinch), within the same limits as the wheel. */
  zoomByFactor(factor: number): void {
    this.zoom = zoomedByFactor(this.zoom, factor);
    this.resize();
  }

  /** Smoothly keeps the camera centred on a ground position. */
  follow(target: Vec2, dt: number, snap = false): void {
    const next = followStep(this.focusPoint, target, dt, FOLLOW_RATE, snap);
    this.focus.set(next.x, 0, next.z);
    this.camera.position.copy(this.focus).add(CAMERA_OFFSET);
    this.camera.lookAt(this.focus);
  }

  /** Ground position under a screen point (on ground +height+ up), or null if the ray misses the ground. */
  groundAt(clientX: number, clientY: number, height = 0): Vec2 | null {
    this.groundPlane.constant = -height;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, new Vector3());
    return hit ? { x: hit.x, z: hit.z } : null;
  }

  /** Where a point in the world is on the screen (client coordinates). */
  screenAt(x: number, y: number, z: number): [x: number, y: number] {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const at = new Vector3(x, y, z).project(this.camera);
    return [rect.left + ((at.x + 1) / 2) * rect.width, rect.top + ((1 - at.y) / 2) * rect.height];
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  }

  private resize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    Object.assign(this.camera, frustum(w, h, this.zoom, this.viewHeight));
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
  }
}
