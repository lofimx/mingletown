import { AmbientLight, AnimationMixer, Box3, DirectionalLight, Group, HemisphereLight, LoopOnce, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer, type AnimationAction, type Object3D } from "three";
import type { ModelLibrary } from "../../framework/three/ModelLibrary";
import { fitted } from "../core/Framing";
import { smoothed, wait } from "../core/Pace";

const TURN = 0.9; // radians a second: a slow turn
const ANGLE = 30; // the camera's, in degrees
const FADE = 0.2;

export interface Shown {
  /** Turns slowly (a thing); a person faces you. */
  readonly spin?: boolean;
  /** A clip played over and over in place of standing (a verb acted out). */
  readonly clip?: string;
  /** It's played once, and held (lying down asleep). */
  readonly hold?: boolean;
  /** Another model held in front of them, smaller (what the verb is done with). */
  readonly prop?: string | null;
}

/**
 * Small live 3D pictures beside the world: whoever you talk to, a word's
 * picture, your own character. One renderer draws them all, one after the
 * other, and copies each into its own plain canvas, so there's never more
 * than one WebGL context besides the world's. Only canvases that can be
 * seen are drawn, and less often on a slow machine (core/Pace). Without WebGL there's none (Studio.open is null), and
 * whoever wanted it keeps its still picture.
 */
export class Studio {
  private readonly stages = new Set<Stage>();
  private last = 0;
  private wait = 0;
  private framed = 0;
  private gap = 16;
  private running = false;

  static open(library: ModelLibrary, still: () => boolean): Studio | null {
    try {
      return new Studio(new WebGLRenderer({ antialias: true, alpha: true }), library, still);
    } catch (error) {
      console.warn("[Pali] no studio", error);
      return null;
    }
  }

  private constructor(private readonly renderer: WebGLRenderer, readonly library: ModelLibrary, private readonly still: () => boolean) {
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.setPixelRatio(1); // sizes below are in real pixels
  }

  /** A canvas's own stage. */
  stage(canvas: HTMLCanvasElement): Stage {
    const stage = new Stage(canvas, this.library, () => this.run());
    this.stages.add(stage);
    return stage;
  }

  /** Something new is on a stage: drawn at the next frame, however slow the machine. */
  private run(): void {
    this.wait = 0;
    if (this.running) return;
    this.running = true;
    this.last = this.framed = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  /** Draws every stage that's on show, then again next time; rests when none is. */
  private frame(now: number): void {
    const showing = [...this.stages].filter((s) => s.showing);
    if (showing.length === 0) {
      this.running = false;
      return;
    }
    this.gap = smoothed(this.gap, Math.max(0, now - this.framed));
    this.framed = now;
    if (now - this.last >= this.wait) {
      const dt = Math.min(0.25, (now - this.last) / 1000);
      this.last = now;
      const from = performance.now();
      for (const stage of showing) stage.draw(this.renderer, dt, this.still());
      this.wait = wait(this.gap, performance.now() - from);
    }
    requestAnimationFrame((t) => this.frame(t));
  }
}

/** One picture: a model, whole, in its canvas. */
export class Stage {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(ANGLE, 1, 0.05, 60);
  private readonly body = new Group();
  private readonly size = new Vector3(1, 1, 1);
  private readonly clips = new Map<string, AnimationAction>();
  private mixer: AnimationMixer | null = null;
  /** Whoever else is in a picture of several things, standing. */
  private readonly others: AnimationMixer[] = [];
  private current: AnimationAction | null = null;
  private shown: Shown = {};
  private turn = 0;
  private asked = "";
  private filled = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly library: ModelLibrary, private readonly wake: () => void) {
    const sun = new DirectionalLight("#fff4e0", 2.4);
    sun.position.set(2, 4, 5);
    this.scene.add(new HemisphereLight("#ffffff", "#9a8a78", 1.6), new AmbientLight("#ffffff", 0.4), sun, this.body);
  }

  get showing(): boolean {
    return this.filled && this.canvas.isConnected && this.canvas.clientWidth > 0 && this.canvas.clientHeight > 0;
  }

  /** Puts +model+ (an assets key) on the stage; false if it can't be loaded, or something else was asked for meanwhile. */
  async put(model: string, shown: Shown = {}): Promise<boolean> {
    this.asked = `${model} ${shown.clip ?? ""} ${shown.prop ?? ""}`;
    const asked = this.asked;
    try {
      const [{ object, animations }, prop] = await Promise.all([this.library.instance(model), shown.prop ? this.library.instance(shown.prop) : null]);
      if (this.asked !== asked) return false;
      this.clear(asked);
      this.shown = shown;
      this.fill(object, prop?.object ?? null);
      this.mixer = new AnimationMixer(object);
      for (const clip of animations) this.clips.set(clip.name, this.mixer.clipAction(clip));
      const held = shown.hold && shown.clip ? this.clips.get(shown.clip) : undefined;
      if (held) {
        held.setLoop(LoopOnce, 1);
        held.clampWhenFinished = true;
      }
      this.mixer.addEventListener("finished", () => this.play(this.resting));
      this.play(this.resting);
      this.wake();
      return true;
    } catch (error) {
      console.warn(`[Pali] no picture of ${model}`, error);
      return false;
    }
  }

  /** Puts several things on the stage, each in its place: a book's picture. What can't be loaded is left out. */
  async compose(things: readonly { readonly model: string; readonly x: number; readonly y: number; readonly z: number; readonly scale: number; readonly turn: number }[]): Promise<void> {
    const asked = `scene ${JSON.stringify(things)}`;
    this.asked = asked;
    const loaded = await Promise.all(things.map((thing) => this.library.instance(thing.model).then((it) => ({ ...it, thing }), () => null)));
    if (this.asked !== asked) return;
    this.clear(asked);
    this.shown = {};
    const scene = new Group();
    for (const it of loaded) {
      if (!it) continue;
      it.object.position.set(it.thing.x, it.thing.y, it.thing.z);
      it.object.rotation.y = it.thing.turn;
      it.object.scale.multiplyScalar(it.thing.scale);
      scene.add(it.object);
      const idle = it.animations.find((a) => a.name === "idle");
      if (!idle) continue;
      const mixer = new AnimationMixer(it.object);
      mixer.clipAction(idle).play();
      mixer.update(0);
      this.others.push(mixer);
    }
    if (scene.children.length === 0) return;
    this.fill(scene, null);
    this.wake();
  }

  /** Something happened off the stage (the canvas is on show again): draw. */
  resume(): void {
    this.wake();
  }

  /** Plays a gesture once. */
  gesture(name: string): void {
    const action = this.clips.get(name);
    if (!action) return;
    action.setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    this.play(name, true);
  }

  clear(asked = ""): void {
    this.asked = asked;
    this.mixer?.stopAllAction();
    this.mixer = null;
    this.others.length = 0;
    this.current = null;
    this.clips.clear();
    this.body.clear();
    this.turn = 0;
    this.filled = false;
    this.canvas.getContext("2d")?.clearRect(0, 0, this.canvas.width, this.canvas.height); // never the last picture under a new name
    delete this.canvas.dataset.drawn;
  }

  draw(renderer: WebGLRenderer, dt: number, still: boolean): void {
    const ratio = Math.min(window.devicePixelRatio, 2);
    const width = Math.round(this.canvas.clientWidth * ratio), height = Math.round(this.canvas.clientHeight * ratio);
    if (this.canvas.width !== width || this.canvas.height !== height) Object.assign(this.canvas, { width, height });
    this.look(width / height);
    if (!still) for (const mixer of [this.mixer, ...this.others]) mixer?.update(dt);
    if (this.shown.spin) this.body.rotation.y = still ? -0.5 : (this.turn += TURN * dt) - 0.5;
    else this.body.rotation.y = 0;
    renderer.setSize(width, height, false);
    renderer.render(this.scene, this.camera);
    const context = this.canvas.getContext("2d");
    context?.clearRect(0, 0, width, height);
    context?.drawImage(renderer.domElement, 0, 0);
    this.canvas.dataset.drawn = "true";
  }

  /** The clip played when nothing else is. */
  private get resting(): string {
    return [this.shown.clip, "idle"].find((name) => name && this.clips.has(name)) ?? "";
  }

  private play(name: string, restart = false): void {
    const action = this.clips.get(name);
    if (!action || (action === this.current && !restart)) return;
    action.reset().play();
    if (this.current && this.current !== action) this.current.crossFadeTo(action, FADE, false);
    this.current = action;
  }

  /** The model, standing on the middle of the stage, with what they're holding. */
  private fill(object: Object3D, prop: Object3D | null): void {
    const box = new Box3().setFromObject(object);
    const middle = box.getCenter(new Vector3());
    object.position.sub(new Vector3(middle.x, box.min.y, middle.z));
    box.getSize(this.size);
    this.body.add(object);
    if (prop) {
      const its = new Box3().setFromObject(prop);
      const size = its.getSize(new Vector3()), centre = its.getCenter(new Vector3());
      const scale = (this.size.y * 0.26) / Math.max(size.x, size.y, size.z, 0.01);
      prop.scale.multiplyScalar(scale);
      prop.position.set(this.size.x * 0.16 - centre.x * scale, this.size.y * 0.34 - its.min.y * scale, this.size.z / 2 + (size.z * scale) / 2 - centre.z * scale);
      this.body.add(prop);
    }
    this.filled = true;
  }

  private look(aspect: number): void {
    const { distance, middle } = fitted(this.size, aspect, ANGLE, this.shown.spin === true);
    this.camera.aspect = aspect;
    this.camera.position.set(0, middle + distance * (this.shown.spin ? 0.3 : 0.12), distance);
    this.camera.lookAt(0, middle, 0);
    this.camera.updateProjectionMatrix();
  }
}
