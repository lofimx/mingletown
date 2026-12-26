import { AnimationMixer, Group, type AnimationAction } from "three";
import { angleDelta } from "../../framework/grid/Movement";
import type { Vec2 } from "../../framework/grid/types";
import type { ModelLibrary } from "../../framework/three/ModelLibrary";

const BEHIND = 0.75; // cells behind you
const CATCH_UP = 4; // closes 1/4 s of the gap per frame-second
const TURN_RATE = 8;

/**
 * An animal led on a rope (an item that follows you: Kāḷī), or someone a
 * quest has you bring along (Noisette): it trails
 * behind you, walking while it catches up and grazing (or standing) when
 * you stop. It
 * goes where you went, so it needs no path of its own.
 */
export class Follower {
  readonly root = new Group();
  private mixer: AnimationMixer | null = null;
  private walk: AnimationAction | null = null;
  private rest: AnimationAction | null = null;
  private current: AnimationAction | null = null;

  /** +behind+: how far, in cells (whoever comes second keeps further back). */
  constructor(at: Vec2, private readonly behind = BEHIND) {
    this.root.position.set(at.x, 0, at.z + behind);
  }

  get position(): Vec2 {
    return { x: this.root.position.x, z: this.root.position.z };
  }

  async load(library: ModelLibrary, model: string): Promise<void> {
    try {
      const { object, animations } = await library.instance(model);
      this.root.add(object);
      this.mixer = new AnimationMixer(object);
      const clip = (name: string) => animations.find((a) => a.name === name);
      const walk = clip("walk");
      const rest = clip("graze") ?? clip("idle");
      this.walk = walk ? this.mixer.clipAction(walk) : null;
      this.rest = rest ? this.mixer.clipAction(rest) : null;
    } catch (error) {
      console.warn(`Pali: no animal ${model}`, error);
    }
  }

  /** Each frame: towards a point behind +leader+ (facing +facing+); +still+ (reduced motion) moves without the walk. */
  update(leader: Vec2, facing: number, dt: number, still: boolean): void {
    const goal = { x: leader.x - Math.sin(facing) * this.behind, z: leader.z - Math.cos(facing) * this.behind };
    const dx = goal.x - this.root.position.x;
    const dz = goal.z - this.root.position.z;
    const gap = Math.hypot(dx, dz);
    const k = Math.min(1, CATCH_UP * dt);
    this.root.position.x += dx * k;
    this.root.position.z += dz * k;
    if (gap > 0.05) {
      const d = angleDelta(this.root.rotation.y, Math.atan2(dx, dz));
      this.root.rotation.y += Math.sign(d) * Math.min(Math.abs(d), TURN_RATE * dt);
    }
    const next = gap > 0.08 && !still ? this.walk : this.rest;
    if (next && next !== this.current) {
      next.reset().play();
      if (this.current) this.current.crossFadeTo(next, 0.2, false);
      this.current = next;
    }
    if (!still) this.mixer?.update(dt);
  }

  dispose(): void {
    this.mixer?.stopAllAction();
    this.root.removeFromParent();
  }
}
