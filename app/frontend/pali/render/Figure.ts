import { AnimationMixer, Box3, DoubleSide, Group, LoopOnce, Mesh, MeshBasicMaterial, RingGeometry, type AnimationAction } from "three";
import { CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { angleDelta } from "../../framework/grid/Movement";
import type { PlayerState, Vec2 } from "../../framework/grid/types";
import type { ModelLibrary } from "../../framework/three/ModelLibrary";

const TURN_RATE = 12; // radians/sec toward target facing
const REMOTE_FOLLOW = 10; // remote players close 1/10 s of their gap per frame-second
const LABEL_AT = 0.95; // over a person's head
const ABOVE = 0.16; // of a label over a head
const FADE = 0.2; // seconds to blend between standing and walking

/**
 * One person in the world: a character on Kenney's rig (its model chosen by
 * character and era, script/pali/build_models.ts) that stands and walks,
 * with a name label and the "you can call them" ring. NPCs also gesture
 * as they speak (a clip played once, then back to standing).
 */
export class Figure {
  readonly root = new Group();
  private readonly ring: Mesh;
  private mixer: AnimationMixer | null = null;
  private readonly clips = new Map<string, AnimationAction>();
  private current: AnimationAction | null = null;
  private target: Vec2;
  private targetFacing: number;
  private moving = false;
  /** A gesture playing once, until it finishes or the figure walks. */
  private gesturing: AnimationAction | null = null;
  /** Seated (to meditate) until they walk or get up. */
  private sitting = false;
  private readonly label: HTMLElement;
  private readonly labelObject: CSS2DObject;

  constructor(readonly username: string, state: PlayerState, private readonly remote: boolean) {
    this.root.position.set(state.x, 0, state.z);
    this.root.rotation.y = state.facing;
    this.target = { x: state.x, z: state.z };
    this.targetFacing = state.facing;

    this.ring = new Mesh(new RingGeometry(0.28, 0.36, 32), new MeshBasicMaterial({ color: "#EFC72A", side: DoubleSide, transparent: true, opacity: 0.9 }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.02;
    this.ring.visible = false;
    this.root.add(this.ring);

    const label = document.createElement("div");
    label.className = remote ? "pl-label" : "pl-label pl-label--self";
    label.textContent = state.username;
    this.label = label;
    this.labelObject = new CSS2DObject(label);
    this.labelObject.position.set(0, LABEL_AT, 0);
    this.root.add(this.labelObject);
  }

  /** Loads the body (the label and ring show meanwhile, and stay if it can't be loaded). */
  async load(library: ModelLibrary, model: string): Promise<void> {
    try {
      const { object, animations } = await library.instance(model);
      // Someone much taller or shorter than a person (a unicorn, a bunny) wears their name over their own head.
      const top = new Box3().setFromObject(object).max.y;
      if (Number.isFinite(top) && Math.abs(top + ABOVE - LABEL_AT) > 0.12) this.labelObject.position.y = Math.max(0.55, top + ABOVE);
      this.root.add(object);
      this.mixer = new AnimationMixer(object);
      this.mixer.addEventListener("finished", (e) => {
        if (e.action === this.gesturing) this.gesturing = null;
      });
      for (const clip of animations) this.clips.set(clip.name, this.mixer.clipAction(clip));
      this.play("idle");
    } catch (error) {
      console.warn(`Pali: no character ${model}`, error);
    }
  }

  get position(): Vec2 {
    return { x: this.root.position.x, z: this.root.position.z };
  }

  /** Local player: place exactly. Remote players: glide toward it. */
  setState(x: number, z: number, facing: number): void {
    this.target = { x, z };
    this.targetFacing = facing;
    if (!this.remote) this.root.position.set(x, this.root.position.y, z);
  }

  setMoving(moving: boolean): void {
    this.moving = moving;
  }

  /** Relabels the figure: an NPC's name in the chosen language and script. */
  setLabel(text: string, lang: string): void {
    this.label.textContent = text;
    this.label.lang = lang;
  }

  /** Plays a gesture once (false if this body has no such clip). */
  gesture(name: string): boolean {
    const action = this.clips.get(name);
    if (!action) return false;
    action.setLoop(LoopOnce, 1);
    action.clampWhenFinished = true; // hold the last pose while fading back to standing
    this.gesturing = action;
    this.play(name, true);
    return true;
  }

  /** Sits down (Kenney's sit clip, held), or stands up again; walking also stands you up. */
  setSitting(on: boolean): void {
    this.hold(on, "sit", 0);
  }

  /** Lies down in a bed +height+ off the ground (the clip that lies on its back, held), or gets up. */
  setLying(on: boolean, height = 0): void {
    this.hold(on, "die", height);
  }

  private hold(on: boolean, clip: string, height: number): void {
    this.sitting = on;
    this.root.position.y = on ? height : 0;
    const action = this.clips.get(clip);
    if (!on || !action) return;
    action.setLoop(LoopOnce, 1);
    action.clampWhenFinished = true; // stay so
    this.gesturing = null;
    this.play(clip, true);
  }

  get seated(): boolean {
    return this.sitting;
  }

  /** Turns to face a point on the ground (an NPC turning to whoever talks to them). */
  faceTowards(at: Vec2): void {
    const dx = at.x - this.root.position.x;
    const dz = at.z - this.root.position.z;
    if (Math.hypot(dx, dz) > 0.01) this.targetFacing = Math.atan2(dx, dz);
  }

  /** The "you can call this player" aura. */
  setHighlighted(on: boolean): void {
    this.ring.visible = on;
  }

  private play(name: string, restart = false): void {
    const action = this.clips.get(name);
    if (!action || (action === this.current && !restart)) return;
    action.reset().play();
    if (this.current && this.current !== action) this.current.crossFadeTo(action, FADE, false);
    this.current = action;
  }

  /** Each frame; +still+ (reduced motion) glides without the walk cycle. */
  update(dt: number, still: boolean): void {
    if (this.remote) {
      const k = Math.min(1, REMOTE_FOLLOW * dt);
      const dx = this.target.x - this.root.position.x;
      const dz = this.target.z - this.root.position.z;
      this.root.position.x += dx * k;
      this.root.position.z += dz * k;
      this.moving = Math.hypot(dx, dz) > 0.02;
    }
    const d = angleDelta(this.root.rotation.y, this.targetFacing);
    this.root.rotation.y += Math.sign(d) * Math.min(Math.abs(d), TURN_RATE * dt);
    if (this.moving) this.gesturing = null;
    if (this.moving && this.sitting) this.hold(false, "", 0);
    if (!this.gesturing && !this.sitting) this.play(this.moving && !still ? "walk" : "idle");
    this.mixer?.update(dt);
  }

  dispose(): void {
    this.mixer?.stopAllAction();
    this.root.removeFromParent();
    this.root.traverse((o) => {
      if (o instanceof CSS2DObject) o.element.remove();
    });
  }
}
