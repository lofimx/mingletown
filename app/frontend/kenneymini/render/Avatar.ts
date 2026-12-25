import { AnimationAction, AnimationMixer, DoubleSide, LoopOnce, Group, Mesh, MeshBasicMaterial, Quaternion, RingGeometry, Vector3, type Object3D } from "three";
import { CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import type { ModelLibrary } from "../../framework/three/ModelLibrary";
import { attackFor, gripFor, HAND, SWEEP_S, sweepAt, type Grip } from "../core/Grips";
import { angleDelta } from "../../framework/grid/Movement";
import type { PlayerState, Vec2 } from "../../framework/grid/types";

const TURN_RATE = 12; // radians/sec toward target facing
const REMOTE_FOLLOW = 10; // remote players close 1/10 s of their gap per frame-second
const STAB = 0.25; // how far a stab thrusts the arm (and spear) forward
const STAB_S = 0.35; // seconds
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

/** One player's character model, animations and floating name label. */
export class Avatar {
  readonly root = new Group();
  private mixer: AnimationMixer | null = null;
  private idle: AnimationAction | null = null;
  private walk: AnimationAction | null = null;
  private attack: AnimationAction | null = null;
  /** Standing with a weapon in the right fist, and loosing an arrow from that pose. */
  private holding: AnimationAction | null = null;
  private shoot: AnimationAction | null = null;
  private arm: Object3D | null = null;
  /** Seconds into a stab, or a sword's sweep, or null. */
  private stabbing: number | null = null;
  private sweeping: number | null = null;
  private readonly armRest = new Vector3();
  private readonly heartsEl: HTMLElement;
  private shownHearts: number | null = null;
  private moving = false;
  private target: Vec2;
  private targetFacing: number;
  private readonly ring: Mesh;
  /** The weapon model key asked to hold, and the one held (with its kind). */
  private wanted: string | null = null;
  private held: { kind: string; object: Object3D; grip: Grip } | null = null;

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
    this.heartsEl = document.createElement("span");
    this.heartsEl.className = "km-label__hearts";
    this.heartsEl.hidden = true;
    label.append(this.heartsEl);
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

  /** Jumps to a spot (a knock-out sends people back to the spawn). */
  snapTo(x: number, z: number): void {
    this.target = { x, z };
    this.root.position.set(x, 0, z);
  }

  /**
   * An attack, once, by what you hold (Grips.attackFor): a sword sweeps
   * sideways across the front (the arm turns from the right to the left,
   * the blade laid flat), a spear stabs (the arm thrusts forward and back),
   * a bow looses an arrow (the world flies it), bare hands punch.
   */
  swing(): void {
    const attack = attackFor(this.held?.kind ?? null);
    if (attack === "stab" || attack === "sweep") {
      if (attack === "stab") this.stabbing = 0;
      else this.sweeping = 0;
      return;
    }
    const action = attack === "shoot" ? this.shoot : this.attack;
    const base = this.base();
    if (!action || !base) return;
    action.reset().play();
    base.crossFadeTo(action, 0.08, false);
  }

  /**
   * Holds a weapon of +kind+ (+key+: its model, the characters pack's) in
   * the right fist, as Grips says, or nothing (null). It's a child of the
   * arm-right bone, so it follows every animation; holding anything, the
   * character stands in the "holding-right" pose, its arm forward.
   */
  async hold(library: ModelLibrary, kind: string | null, key: string | null): Promise<void> {
    if (key === this.wanted) return;
    this.wanted = key;
    const object = key ? (await library.instance(key)).object : null;
    if (this.wanted !== key) return; // asked for something else meanwhile
    const before = this.base();
    this.held?.object.removeFromParent();
    this.held = null;
    if (object && kind && this.arm) {
      const grip = gripFor(kind);
      place(object, grip, grip.tilt);
      this.arm.add(object);
      this.held = { kind, object, grip };
    }
    const after = this.base();
    if (before && after && before !== after) {
      after.reset().play();
      before.crossFadeTo(after, 0.15, false);
    }
  }

  /** What the character does between attacks: walk, stand holding a weapon, or stand. */
  private base(): AnimationAction | null {
    if (this.moving) return this.walk;
    return (this.held && this.holding) || this.idle;
  }

  /** A sword's sweep: turns the posed arm about the torso's up, the blade laid flat for it. */
  private sweep(dt: number): void {
    if (this.sweeping === null || !this.arm) return;
    this.sweeping += dt;
    const t = Math.min(1, this.sweeping / SWEEP_S);
    const { yaw, flat } = sweepAt(t);
    this.arm.quaternion.premultiply(new Quaternion().setFromAxisAngle(Y, yaw));
    if (this.held) place(this.held.object, this.held.grip, this.held.grip.tilt + (Math.PI / 2 - this.held.grip.tilt) * flat);
    if (t >= 1) this.sweeping = null;
  }

  /** A stab: the arm thrusts along its length and back (after the mixer has posed it). */
  private stab(dt: number): void {
    if (this.stabbing === null || !this.arm) return;
    this.stabbing += dt;
    const t = Math.min(1, this.stabbing / STAB_S);
    const along = new Vector3(-1, 0, 0).applyQuaternion(this.arm.quaternion);
    this.arm.position.copy(this.armRest).addScaledVector(along, STAB * Math.sin(Math.PI * t));
    if (t >= 1) this.stabbing = null;
  }

  /** Hearts on the name label, in a fight while hurt (null: hidden). */
  setHearts(hearts: number | null, max: number): void {
    if (hearts === this.shownHearts) return;
    this.shownHearts = hearts;
    this.heartsEl.hidden = hearts === null;
    this.heartsEl.textContent = hearts === null ? "" : " " + "♥".repeat(hearts) + "♡".repeat(max - hearts);
    if (hearts !== null) this.heartsEl.setAttribute("aria-label", `${hearts} of ${max} hearts`);
  }

  /** The "you can call this player" aura. */
  setHighlighted(on: boolean): void {
    this.ring.visible = on;
  }

  setMoving(moving: boolean): void {
    if (moving === this.moving) return;
    const from = this.base();
    this.moving = moving;
    const to = this.base();
    if (from && to && from !== to) {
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
    this.stab(dt);
    this.sweep(dt);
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
    this.arm = object.getObjectByName("arm-right") ?? null;
    if (this.arm) this.armRest.copy(this.arm.position); // the clips only turn the arm, so this is where a stab starts and ends
    this.mixer = new AnimationMixer(object);
    const clip = (name: string) => animations.find((a) => a.name === name);
    const idleClip = clip("idle");
    const walkClip = clip("walk");
    this.idle = idleClip ? this.mixer.clipAction(idleClip) : null;
    this.walk = walkClip ? this.mixer.clipAction(walkClip) : null;
    const holdingClip = clip("holding-right");
    this.holding = holdingClip ? this.mixer.clipAction(holdingClip) : null;
    const once = (name: string) => {
      const c = clip(name);
      if (!c) return null;
      const action = this.mixer!.clipAction(c);
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true; // hold the last pose while fading back
      return action;
    };
    this.attack = once("attack-melee-right");
    this.shoot = once("holding-right-shoot");
    this.mixer.addEventListener("finished", (e) => {
      const base = this.base();
      if ((e.action !== this.attack && e.action !== this.shoot) || !base) return;
      base.reset().play();
      e.action.crossFadeTo(base, 0.15, false);
    });
    this.idle?.play();
  }
}

/** Places a held weapon in the fist by its grip, tipped forward by +tilt+ (Grips). */
function place(object: Object3D, grip: Grip, tilt: number): void {
  const turn = new Quaternion().setFromAxisAngle(Y, grip.turn);
  object.quaternion.setFromAxisAngle(Z, tilt).multiply(turn);
  const at = new Vector3(...grip.at).applyQuaternion(object.quaternion);
  object.position.set(...HAND).sub(at);
}
