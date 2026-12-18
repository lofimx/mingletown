import { AnimationAction, AnimationMixer, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry } from "three";
import { CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import type { ModelLibrary } from "./ModelLibrary";
import { angleDelta } from "../../framework/grid/Movement";
import type { PlayerState, Vec2 } from "../../framework/grid/types";

const TURN_RATE = 12; // radians/sec toward target facing
const REMOTE_FOLLOW = 10; // remote players close 1/10 s of their gap per frame-second

/** One player's character model, animations and floating name label. */
export class Avatar {
  readonly root = new Group();
  private mixer: AnimationMixer | null = null;
  private idle: AnimationAction | null = null;
  private walk: AnimationAction | null = null;
  private moving = false;
  private target: Vec2;
  private targetFacing: number;
  private readonly ring: Mesh;

  private constructor(
    readonly username: string,
    private character: string,
    state: PlayerState,
    private readonly remote: boolean,
  ) {
    this.root.position.set(state.x, 0, state.z);
    this.root.rotation.y = state.facing;
    this.target = { x: state.x, z: state.z };
    this.targetFacing = state.facing;

    this.ring = new Mesh(
      new RingGeometry(0.32, 0.42, 32),
      new MeshBasicMaterial({ color: "#ffd23f", side: DoubleSide, transparent: true, opacity: 0.9 }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.02;
    this.ring.visible = false;
    this.root.add(this.ring);

    const label = document.createElement("div");
    label.className = remote ? "km-label" : "km-label km-label--self";
    label.textContent = state.username;
    const labelObject = new CSS2DObject(label);
    labelObject.position.set(0, 1.0, 0);
    this.root.add(labelObject);
  }

  static async create(library: ModelLibrary, state: PlayerState, remote: boolean): Promise<Avatar> {
    const avatar = new Avatar(state.username, state.character, state, remote);
    await avatar.loadModel(library);
    return avatar;
  }

  get position(): Vec2 {
    return { x: this.root.position.x, z: this.root.position.z };
  }

  /** Local player: place exactly. Remote players: glide toward it. */
  setState(x: number, z: number, facing: number): void {
    this.target = { x, z };
    this.targetFacing = facing;
    if (!this.remote) this.root.position.set(x, 0, z);
  }

  /** The "you can call this player" aura. */
  setHighlighted(on: boolean): void {
    this.ring.visible = on;
  }

  setMoving(moving: boolean): void {
    if (moving === this.moving) return;
    this.moving = moving;
    const [from, to] = moving ? [this.idle, this.walk] : [this.walk, this.idle];
    if (from && to) {
      to.reset().play();
      from.crossFadeTo(to, 0.15, false);
    }
  }

  update(dt: number): void {
    if (this.remote) {
      const k = Math.min(1, REMOTE_FOLLOW * dt);
      const dx = this.target.x - this.root.position.x;
      const dz = this.target.z - this.root.position.z;
      this.root.position.x += dx * k;
      this.root.position.z += dz * k;
      this.setMoving(Math.hypot(dx, dz) > 0.02);
    }
    const d = angleDelta(this.root.rotation.y, this.targetFacing);
    this.root.rotation.y += Math.sign(d) * Math.min(Math.abs(d), TURN_RATE * dt);
    this.mixer?.update(dt);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      if (o instanceof CSS2DObject) o.element.remove();
    });
  }

  private async loadModel(library: ModelLibrary): Promise<void> {
    const { object, animations } = await library.instance(`characters/${this.character}`);
    this.root.add(object);
    this.mixer = new AnimationMixer(object);
    const clip = (name: string) => animations.find((a) => a.name === name);
    const idleClip = clip("idle");
    const walkClip = clip("walk");
    this.idle = idleClip ? this.mixer.clipAction(idleClip) : null;
    this.walk = walkClip ? this.mixer.clipAction(walkClip) : null;
    this.idle?.play();
  }
}
