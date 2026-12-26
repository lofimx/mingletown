import { CircleGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry } from "three";
import type { Vec2 } from "../../framework/grid/types";

/** Where a dragon's fire will land (core/Breath): a red ring on the ground, filling as it comes. Under reduced motion it's simply there. */
export class FireMark {
  readonly root = new Group();
  private readonly fill: Mesh;

  constructor(radius: number) {
    const paint = (opacity: number, colour: string) => new MeshBasicMaterial({ color: colour, side: DoubleSide, transparent: true, opacity, depthWrite: false });
    this.fill = new Mesh(new CircleGeometry(radius, 40), paint(0.55, "#f2622e"));
    this.root.add(new Mesh(new RingGeometry(radius - 0.09, radius, 48), paint(0.95, "#ffd34d")), new Mesh(new CircleGeometry(radius, 40), paint(0.28, "#d8261c")), this.fill);
    this.root.children.forEach((c, i) => (c.position.z = i * 0.004));
    this.root.rotation.x = -Math.PI / 2;
    this.root.position.y = 0.05;
    this.root.visible = false;
  }

  show(at: Vec2 | null, heat: number, still: boolean): void {
    this.root.visible = at !== null;
    if (!at) return;
    this.root.position.set(at.x, 0.05, at.z);
    const size = still ? 1 : Math.max(0.05, heat);
    this.fill.scale.set(size, size, 1);
  }
}
