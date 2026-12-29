import { CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, OctahedronGeometry, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, type BufferGeometry, type Object3D } from "three";
import { COLOURS, type Outfit, type Piece, type Worn } from "../core/Outfits";

const WORN = "worn"; // what we put on, to take off again
const material = (hex: string): MeshStandardMaterial => new MeshStandardMaterial({ color: hex, roughness: 0.8, side: DoubleSide });

function put(group: Group, geometry: BufferGeometry, hex: string, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(geometry, material(hex));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

/** Each piece in the space of the bone it's worn on: a head from 0 to 0.38 up, a back 0.16 behind. */
const CUT: Readonly<Record<Piece, (hex: string) => Group>> = {
  chapeau: (hex) => {
    const hat = new Group();
    put(hat, new CylinderGeometry(0.36, 0.38, 0.03, 18), hex, 0, 0.35, 0);
    put(hat, new CylinderGeometry(0.11, 0.22, 0.24, 14), hex, 0, 0.48, 0);
    put(hat, new CylinderGeometry(0.205, 0.225, 0.07, 14), hex === COLOURS.vert.hex ? COLOURS.violet.hex : COLOURS.vert.hex, 0, 0.4, 0);
    put(hat, new ConeGeometry(0.11, 0.24, 12), hex, 0.04, 0.69, 0).rotation.z = -0.4;
    return hat;
  },
  fleurs: (hex) => {
    const crown = new Group();
    put(crown, new TorusGeometry(0.235, 0.025, 6, 20), COLOURS.vert.hex, 0, 0.33, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 9; i++) {
      const a = (i * 2 * Math.PI) / 9, x = Math.cos(a) * 0.245, z = Math.sin(a) * 0.245;
      put(crown, new SphereGeometry(0.05, 7, 5), i % 3 ? hex : COLOURS.blanc.hex, x, 0.35, z);
      put(crown, new SphereGeometry(0.024, 6, 4), COLOURS.jaune.hex, x * 1.13, 0.375, z * 1.13);
    }
    return crown;
  },
  "couronne-or": (hex) => {
    const crown = new Group();
    put(crown, new CylinderGeometry(0.245, 0.235, 0.07, 18, 1, true), hex, 0, 0.36, 0);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI / 2 + (i - 3) * 0.42, tall = 0.16 - Math.abs(i - 3) * 0.03;
      put(crown, new ConeGeometry(0.04, tall, 5), hex, Math.cos(a) * 0.24, 0.39 + tall / 2, Math.sin(a) * 0.24);
    }
    put(crown, new OctahedronGeometry(0.035), COLOURS.rouge.hex, 0, 0.37, 0.25);
    return crown;
  },
  cape: (hex) => {
    const cape = new Group();
    put(cape, new CylinderGeometry(0.17, 0.3, 0.36, 14, 1, true, Math.PI * 0.62, Math.PI * 0.76), hex, 0, -0.03, 0.01);
    put(cape, new TorusGeometry(0.165, 0.025, 6, 18), hex, 0, 0.15, 0).rotation.x = Math.PI / 2;
    return cape;
  },
  ailes: (hex) => {
    const wings = new Group();
    for (const side of [-1, 1]) {
      const wing = new Shape();
      wing.moveTo(0, 0);
      wing.quadraticCurveTo(side * 0.12, 0.34, side * 0.42, 0.3);
      wing.quadraticCurveTo(side * 0.36, 0.16, side * 0.38, 0.02);
      wing.quadraticCurveTo(side * 0.28, 0.08, side * 0.24, -0.08);
      wing.quadraticCurveTo(side * 0.14, 0.02, 0, -0.1);
      put(wings, new ShapeGeometry(wing), hex, side * 0.03, 0.05, -0.18).rotation.y = side * 0.45;
    }
    return wings;
  },
};

/** Little lights where the piece is seen: stars, moons or glitter. */
function sparkle(group: Group, { piece, sparkle: kind, colour }: Worn): void {
  if (!kind) return;
  const pale = colour === "jaune" || colour === "blanc" || colour === "or" ? COLOURS.violet.hex : "#ffe27a";
  const shape = () => (kind === "etoiles" ? new OctahedronGeometry(0.032) : kind === "lunes" ? new CircleGeometry(0.032, 9, 0.6, Math.PI * 1.2) : new OctahedronGeometry(0.016));
  const n = kind === "paillettes" ? 22 : 8;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, k = ((i * 7) % n) / n;
    const at: [number, number, number] = piece === "cape" ? [Math.sin((k - 0.5) * 1.9) * 0.27, -0.16 + ((i * 5) % n) / n * 0.26, -Math.cos((k - 0.5) * 1.9) * 0.27]
      : piece === "ailes" ? [(i % 2 ? 1 : -1) * (0.08 + k * 0.24), 0.08 + ((i * 3) % n) / n * 0.14, -0.27]
        : piece === "chapeau" ? [Math.cos(a) * (0.225 - k * 0.09), 0.45 + k * 0.16, Math.sin(a) * (0.225 - k * 0.09)] : [Math.cos(a) * 0.27, 0.36 + k * 0.05, Math.sin(a) * 0.27];
    const mesh = put(group, shape(), pale, ...at);
    if (kind === "lunes") mesh.lookAt(at[0] * 4, at[1], at[2] * 4);
    (mesh.material as MeshStandardMaterial).emissive.set(pale);
  }
}

/** Dresses a character's +body+ in +outfit+: on its head (in place of what it usually has there) and on its back. */
export function dress(body: Object3D, outfit: Outfit): void {
  for (const [bone, worn] of [["head", outfit.head], ["torso", outfit.back]] as const) {
    const on = body.getObjectByName(bone);
    if (!on) continue;
    on.children.find((c) => c.name === WORN)?.removeFromParent(); // (the head hangs from the torso, with its own)
    if (bone === "head") for (const usual of on.children) usual.visible = !worn;
    if (!worn) continue;
    const piece = CUT[worn.piece](COLOURS[worn.colour].hex);
    sparkle(piece, worn);
    piece.name = WORN;
    on.add(piece);
  }
}
