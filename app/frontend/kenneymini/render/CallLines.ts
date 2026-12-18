import { CylinderGeometry, Mesh, MeshBasicMaterial, Object3D, Quaternion, Vector3 } from "three";
import type { ConnectionLineData } from "../../framework/video/VideoMesh";
import type { Vec2 } from "../../framework/grid/types";

const HEIGHT = 0.45;
const UP = new Vector3(0, 1, 0);

/** Pulsing lines between players who are on a call together (visible to everyone). */
export class CallLines {
  readonly root = new Object3D();
  private readonly material = new MeshBasicMaterial({ color: "#ffd23f", transparent: true, opacity: 0.85 });
  private readonly geometry = new CylinderGeometry(1, 1, 1, 6);
  private readonly meshes: Mesh[] = [];
  private time = 0;

  update(lines: readonly ConnectionLineData[], positionOf: (username: string) => Vec2 | null, dt: number): void {
    this.time += dt;
    const radius = 0.025 + 0.012 * (1 + Math.sin(this.time * 4)) / 2;
    let used = 0;
    for (const line of lines) {
      const a = positionOf(line.from);
      const b = positionOf(line.to);
      if (!a || !b) continue;
      const mesh = this.meshes[used] ?? this.addMesh();
      const from = new Vector3(a.x, HEIGHT, a.z);
      const to = new Vector3(b.x, HEIGHT, b.z);
      const length = from.distanceTo(to);
      mesh.position.copy(from).add(to).multiplyScalar(0.5);
      mesh.quaternion.copy(new Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize()));
      mesh.scale.set(radius, length, radius);
      mesh.visible = length > 0.01;
      used++;
    }
    for (let i = used; i < this.meshes.length; i++) this.meshes[i].visible = false;
  }

  private addMesh(): Mesh {
    const mesh = new Mesh(this.geometry, this.material);
    this.meshes.push(mesh);
    this.root.add(mesh);
    return mesh;
  }
}
