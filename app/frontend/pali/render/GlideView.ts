import {
  AmbientLight, AnimationMixer, BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Fog, Group, HemisphereLight, Mesh, MeshLambertMaterial, PerspectiveCamera, PlaneGeometry,
  Scene, SRGBColorSpace, TubeGeometry, Vector3, WebGLRenderer, type Object3D,
} from "three";
import type { ModelLibrary } from "../../framework/three/ModelLibrary";
import { GLIDE_SECONDS, glideAt, propsBeside, SLIDE, ZIP_LENGTH, type GlideKind } from "../core/Glide";
import type { Outfit } from "../core/Outfits";
import { dress } from "./wardrobe";

const HALF = 2.9; // of the passage's width
const TALL = 4.6;
const vector = (kind: GlideKind, t: number, up = 0): Vector3 => {
  const { x, y, z } = glideAt(kind, t);
  return new Vector3(x, y + up, z);
};

export interface GlideScene {
  readonly kind: GlideKind;
  /** The rider's model, and what they wear. */
  readonly rider: string;
  readonly outfit: Outfit;
  /** The models that go by: of the room behind you, and of the one ahead. */
  readonly from: readonly string[];
  readonly to: readonly string[];
}

/**
 * The view from just behind you as you go down a zipline or the slide
 * (core/Glide), with the castle's walls and both rooms' things going past.
 * Nothing in it matters: where it can't be drawn, you still get there.
 */
export async function playGlide(host: HTMLElement, library: ModelLibrary, { kind, rider, outfit, from, to }: GlideScene): Promise<void> {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true });
  } catch (error) {
    console.warn("[Pali] no view of the glide", error);
    return;
  }
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const frame = Object.assign(document.createElement("div"), { className: "pl-glide" });
  frame.setAttribute("aria-hidden", "true");
  frame.dataset.testid = "glide";
  frame.append(renderer.domElement);
  host.append(frame);

  const scene = new Scene();
  scene.background = new Color("#3b2a5e");
  scene.fog = new Fog("#3b2a5e", 9, 30);
  scene.add(new HemisphereLight("#ffffff", "#9d86c9", 2.1), new AmbientLight("#ffffff", 0.7), passage(kind));
  const camera = new PerspectiveCamera(66, 1, 0.1, 60);
  const you = new Group();
  scene.add(you);
  const mixers: AnimationMixer[] = [];

  const props = propsBeside(kind, from, to);
  await Promise.all([
    library.instance(rider).then(({ object, animations }) => {
      dress(object, outfit);
      you.add(object);
      const clip = animations.find((a) => a.name === (kind === "zip" ? "holding-both" : "sit"));
      if (!clip) return;
      const mixer = new AnimationMixer(object);
      mixer.clipAction(clip).play();
      mixers.push(mixer);
    }),
    ...props.map(async (prop) => {
      const { object } = await library.instance(prop.model);
      object.position.set(prop.x, prop.y, prop.z);
      object.rotation.y = prop.turn;
      scene.add(object);
    }),
  ].map((loading) => loading.catch(() => undefined)));

  await new Promise<void>((resolve) => {
    let start = 0, last = 0;
    const draw = (now: number): void => {
      start ||= now;
      const t = Math.min(1, (now - start) / 1000 / GLIDE_SECONDS);
      for (const mixer of mixers) mixer.update(last ? Math.min(0.1, (now - last) / 1000) : 0);
      last = now;
      const at = vector(kind, t), ahead = vector(kind, t + 0.04);
      you.position.copy(at);
      if (kind === "zip") you.position.y -= 0.85; // hanging from the rope
      you.rotation.y = Math.atan2(ahead.x - at.x, ahead.z - at.z);
      const back = vector(kind, t - (kind === "zip" ? 0.07 : 0.055), kind === "zip" ? 0.35 : 1.15);
      camera.position.copy(back);
      if (kind === "zip") camera.position.x += 0.75; // beside the rope, not under it
      camera.lookAt(vector(kind, t + 0.05, kind === "zip" ? -0.7 : 0.2));
      const width = frame.clientWidth || 1, height = frame.clientHeight || 1;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      renderer.render(scene, camera);
      if (t < 1) requestAnimationFrame(draw);
      else resolve();
    };
    requestAnimationFrame(draw);
  });
}

const lambert = (color: string): MeshLambertMaterial => new MeshLambertMaterial({ color, side: DoubleSide });

/** The castle round the way: a long passage with its rope, or a round tower with the slide winding down it. */
function passage(kind: GlideKind): Object3D {
  const castle = new Group();
  const add = (mesh: Mesh, x = 0, y = 0, z = 0): Mesh => {
    mesh.position.set(x, y, z);
    castle.add(mesh);
    return mesh;
  };
  if (kind === "slide") {
    add(new Mesh(new CylinderGeometry(8, 8, SLIDE.drop + 12, 20, 1, true), lambert("#8d6cbf")), 0, SLIDE.drop / 2, 0);
    add(new Mesh(new CylinderGeometry(0.9, 0.9, SLIDE.drop + 12, 12), lambert("#b99be0")), 0, SLIDE.drop / 2, 0);
    for (let i = 0; i < 26; i++) { // warm windows, and stones
      const a = i * 2.4, y = SLIDE.drop + 3 - i * 0.6;
      const stone = add(new Mesh(new BoxGeometry(1, i % 3 ? 0.4 : 1.2, 0.1), lambert(i % 3 ? "#a584d4" : "#ffd98a")), Math.cos(a) * 7.9, y, Math.sin(a) * 7.9);
      stone.lookAt(0, y, 0);
    }
    const points = Array.from({ length: 90 }, (_, i) => vector("slide", -0.1 + (i / 89) * 1.3));
    const along = (dy: number, out: number, r: number, color: string) => add(new Mesh(new TubeGeometry(new CatmullRomCurve3(points.map((p) => {
      const far = Math.hypot(p.x, p.z);
      return new Vector3(p.x * (1 + out / far), p.y + dy, p.z * (1 + out / far));
    })), 180, r, 8), lambert(color)));
    along(-0.62, 0, 0.6, "#f7cf3a");
    along(0, -0.62, 0.12, "#4f9d45");
    along(0, 0.62, 0.12, "#4f9d45");
    return castle;
  }
  const length = ZIP_LENGTH + 20, middle = -ZIP_LENGTH / 2;
  const floor = add(new Mesh(new PlaneGeometry(HALF * 2, length), lambert("#c9a5e8")), 0, 0, middle);
  floor.rotation.x = -Math.PI / 2;
  for (const side of [-1, 1]) {
    add(new Mesh(new PlaneGeometry(length, TALL), lambert("#a584d4")), side * HALF, TALL / 2, middle).rotation.y = -side * (Math.PI / 2);
    for (let i = 0; i < 14; i++) {
      const z = 4 - i * 3.2;
      add(new Mesh(new BoxGeometry(0.3, TALL, 0.4), lambert("#6a4a99")), side * (HALF - 0.1), TALL / 2, z);
      add(new Mesh(new BoxGeometry(0.08, 1, 0.7), lambert("#ffd98a")), side * (HALF - 0.05), 3, z - 1.6);
    }
  }
  for (const [x, y, w, h] of [[-2.1, TALL / 2, 1.7, TALL], [2.1, TALL / 2, 1.7, TALL], [0, TALL - 0.4, 3, 0.8]]) add(new Mesh(new BoxGeometry(w, h, 0.5), lambert("#8d6cbf")), x, y, middle); // from one room into the other
  add(new Mesh(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 30 }, (_, i) => vector("zip", -0.2 + i * 0.05, 0.12))), 80, 0.02, 6), lambert("#f0d9a8")));
  return castle;
}
