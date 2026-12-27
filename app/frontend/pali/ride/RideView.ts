import {
  AmbientLight, AnimationMixer, BoxGeometry, BufferAttribute, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Euler, Fog, Group, HemisphereLight, InstancedMesh, LoopOnce,
  Matrix4, Mesh, MeshLambertMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Points, PointsMaterial, Quaternion, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
  BufferGeometry, type AnimationAction, type Material, type Object3D,
} from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { ModelLibrary } from "../../framework/three/ModelLibrary";
import type { Journey } from "./core/Journey";
import { chance, EVERY, MODELS, propsIn, tunnelAt, type Prop, type Zone } from "./core/Scenery";
import { frameAt, LENGTH, type Frame } from "./core/Track";

const BEHIND = 14, AHEAD = 72, PIECES = BEHIND + AHEAD; // units of track there are at once
const SPARKS = 260;
const ON_RAILS = 0.12; // a car's height over them
const COUPLED = 2.05; // from the front car to the one behind
const CROSSING = 1.6; // seconds to walk from one to the other
const LOOKING = 1.4; // seconds for the camera to go with you
const UP = new Vector3(0, 1, 0);

/** Where the rider sits, lies back, and sleeps, in their car. */
const SEAT = new Vector3(0, 0.36, -0.06), BACK = new Vector3(0, 0.34, 0.02), MAT = new Vector3(-0.12, 0.38, 0.02);

/**
 * The ride, drawn: a stretch of tunnel, rails and what stands beside them
 * (core/Scenery) round a train of two cars, seen from just behind it. All
 * of it is where the track says (core/Track), so it goes by as fast as the
 * train goes; what moves by itself goes faster and slower with it.
 */
export class RideView {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(58, 1, 0.1, 90);
  private readonly fog = new Fog("#3a2d5c", 14, AHEAD - 8);
  private readonly lamp = new PointLight("#ffe2b0", 26, 22, 1.4);
  private readonly sky = new HemisphereLight("#ffffff", "#8a78c0", 1.5);
  private readonly glow = new AmbientLight("#ffffff", 0.7);
  private readonly rails: InstancedMesh[] = [];
  private readonly walls = slices(wallSlice());
  private readonly floors = slices(new PlaneGeometry(2, 1).rotateX(-Math.PI / 2));
  private readonly posts = slices(new BoxGeometry(0.16, 1, 0.16).translate(0, -0.5, 0));
  private readonly sparks = new Points(new BufferGeometry(), new PointsMaterial({ size: 0.13, vertexColors: true, fog: true }));
  private readonly rows = new Map<number, { object: Object3D; prop: Prop; y: number }[]>();
  private readonly models = new Map<string, Object3D>();
  private readonly front = new Group();
  private readonly upright = new Group();
  private readonly flat = new Group();
  private readonly sleeper = new Group();
  private readonly bedding = new Group();
  private readonly rider = new Group();
  private readonly clips = new Map<string, AnimationAction>();
  private mixer: AnimationMixer | null = null;
  private playing: AnimationAction | null = null;
  private first = Number.NaN;
  private clock = 0;
  /** How far the rider has walked to the car behind, and the camera has gone with them: 0 to 1. */
  private crossed = -1;
  private looked = -1;

  /** Null where there's no WebGL: the ride goes on without a picture. */
  static open(host: HTMLElement, library: ModelLibrary): RideView | null {
    try {
      return new RideView(host, new WebGLRenderer({ antialias: true }), library);
    } catch (error) {
      console.warn("[Pali] no view of the ride", error);
      return null;
    }
  }

  private constructor(private readonly host: HTMLElement, private readonly renderer: WebGLRenderer, private readonly library: ModelLibrary) {
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.className = "pl-ride__canvas";
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute("aria-label", "Ton train sous la terre");
    renderer.domElement.lang = "fr";
    host.append(renderer.domElement);
    this.scene.fog = this.fog;
    this.scene.background = new Color("#3a2d5c");
    this.front.add(this.upright, this.flat);
    this.sleeper.add(this.bedding);
    this.scene.add(this.sky, this.glow, this.lamp, this.walls, this.floors, this.posts, this.sparks, this.front, this.sleeper, this.rider);
    this.sparks.frustumCulled = false;
    this.resize();
    new ResizeObserver(() => this.resize()).observe(host);
  }

  /** The train, the rider (+character+: a model) and the scenery. What can't be loaded is left out. */
  async load(character: string): Promise<void> {
    const put = async (parent: Group, model: string, at: readonly [number, number, number] = [0, 0, 0], turn = 0): Promise<void> => {
      const object = await this.model(model);
      if (!object) return;
      object.position.set(...at);
      object.rotation.y = turn;
      parent.add(object);
    };
    await Promise.all([
      put(this.upright, "ride/voiture"), put(this.flat, "ride/voiture-allongee"), put(this.sleeper, "ride/wagon-lit"),
      put(this.bedding, "ride/doudou", [0.3, 0.4, -0.28], -0.5), put(this.bedding, "ride/couverture", [MAT.x, 0.4, 0.12]),
      this.addRider(character), this.addRails(),
      ...MODELS.map(async (key) => {
        const object = await this.model(key);
        if (object) this.models.set(key, object);
      }),
    ]);
    this.first = Number.NaN; // laid again, with everything
    for (const row of this.rows.values()) for (const { object } of row) object.removeFromParent();
    this.rows.clear();
  }

  private async model(key: string): Promise<Object3D | null> {
    try {
      return (await this.library.instance(key)).object;
    } catch (error) {
      console.warn(`[Pali] no model ${key}`, error);
      return null;
    }
  }

  private async addRider(character: string): Promise<void> {
    try {
      const { object, animations } = await this.library.instance(character);
      this.rider.add(object);
      this.mixer = new AnimationMixer(object);
      for (const clip of animations) this.clips.set(clip.name, this.mixer.clipAction(clip));
    } catch (error) {
      console.warn(`[Pali] no character ${character}`, error);
    }
  }

  private async addRails(): Promise<void> {
    const piece = await this.model("coaster-track");
    piece?.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const rails = slices(o.geometry as BufferGeometry, o.material as Material);
      this.rails.push(rails);
      this.scene.add(rails);
    });
  }

  /** Draws +journey+, +dt+ seconds after the last; +still+ (reduced motion): nothing moves by itself, or on its way. */
  draw(journey: Journey, dt: number, still: boolean): void {
    const d = journey.progress * LENGTH;
    this.lay(Math.floor(d) - BEHIND);
    const front = frameAt(d), behind = frameAt(d - COUPLED);
    place(this.front, front);
    place(this.sleeper, behind);
    this.upright.visible = !journey.reclined;
    this.flat.visible = journey.reclined;

    const goal = journey.asleep ? 1 : 0;
    this.crossed = this.crossed < 0 || still ? goal : towards(this.crossed, goal, dt / CROSSING);
    this.looked = this.looked < 0 || still ? goal : towards(this.looked, goal, dt / LOOKING);
    this.bedding.visible = this.crossed === 1;
    this.putRider(journey, dt, still);
    if (!still) this.stir(dt * journey.lively);
    this.lightUp(d);
    this.look(d);
    this.renderer.render(this.scene, this.camera);
    this.renderer.domElement.dataset.drawn = "true";
  }

  private putRider(journey: Journey, dt: number, still: boolean): void {
    const u = this.crossed;
    const crossing = u > 0 && u < 1;
    const [from, to] = [this.front, this.sleeper].map((car, i) => {
      car.updateMatrixWorld();
      return (i === 1 ? MAT : journey.reclined ? BACK : SEAT).clone().applyMatrix4(car.matrixWorld);
    });
    this.rider.position.lerpVectors(from, to, u);
    if (crossing) this.rider.position.y += Math.sin(u * Math.PI) * 0.35;
    this.rider.quaternion.slerpQuaternions(this.front.quaternion, this.sleeper.quaternion, u);
    if (crossing && journey.asleep) this.rider.rotateY(Math.PI);
    this.play(crossing ? "walk" : u === 1 || journey.reclined ? "die" : "sit", crossing);
    this.mixer?.update(still ? 10 : dt); // under reduced motion, straight to how it ends
  }

  private play(name: string, loops: boolean): void {
    const action = this.clips.get(name);
    if (!action || action === this.playing) return;
    if (!loops) {
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    action.reset().play();
    if (this.playing) this.playing.crossFadeTo(action, 0.2, false);
    this.playing = action;
  }

  /** The stretch of tunnel from +first+ on, if it isn't laid already. */
  private lay(first: number): void {
    if (first === this.first) return;
    this.first = first;
    const matrix = new Matrix4(), at = new Vector3(), turned = new Quaternion(), size = new Vector3(), colour = new Color();
    for (let i = 0; i < PIECES; i++) {
      const d = first + i;
      const frame = frameAt(d), { from, to, t, radius, drop } = tunnelAt(d);
      at.set(frame.x, frame.y, frame.z);
      matrix.compose(at, turnOf(frame, turned), size.set(1, 1, 1.25));
      for (const rails of this.rails) rails.setMatrixAt(i, matrix);

      turned.setFromAxisAngle(UP, frame.yaw);
      const post = d % 5 === 0 && drop > 0.3;
      this.posts.setMatrixAt(i, matrix.compose(at, turned, size.set(post ? 1 : 0, post ? drop : 0, post ? 1 : 0)));
      this.posts.setColorAt(i, colour.set("#c23b34"));
      at.y -= drop + 0.02;
      this.walls.setMatrixAt(i, matrix.compose(at, turned, size.set(d % 2 === 0 ? radius : -radius, radius, 1.7)));
      this.floors.setMatrixAt(i, matrix.compose(at, turnOf({ ...frame, roll: 0 }, turned), size.set(radius, 1, 1.7))); // up and down with the rails: no steps
      const shade = 0.92 + chance(d, 3) * 0.16;
      this.walls.setColorAt(i, mixed(colour, from, to, t, "wall").multiplyScalar(shade));
      this.floors.setColorAt(i, mixed(colour, from, to, t, "floor"));
    }
    for (const mesh of [...this.rails, this.walls, this.floors, this.posts]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    this.laySparks(first);
    this.layProps(first);
  }

  private laySparks(first: number): void {
    const places = new Float32Array(SPARKS * 3), colours = new Float32Array(SPARKS * 3), colour = new Color();
    const apart = PIECES / SPARKS, start = Math.ceil(first / apart);
    for (let i = 0; i < SPARKS; i++) {
      const n = start + i, d = n * apart;
      const frame = frameAt(d), { to, radius, drop } = tunnelAt(d);
      const angle = 0.35 + chance(n, 1) * (Math.PI - 0.7), out = radius * (0.8 + chance(n, 2) * 0.14);
      const side = Math.cos(angle) * out;
      places.set([frame.x + Math.cos(frame.yaw) * side, frame.y - drop + Math.sin(angle) * out, frame.z - Math.sin(frame.yaw) * side], i * 3);
      colour.set(to.sparks).toArray(colours, i * 3);
    }
    this.sparks.geometry.setAttribute("position", new BufferAttribute(places, 3));
    this.sparks.geometry.setAttribute("color", new BufferAttribute(colours, 3));
  }

  private layProps(first: number): void {
    const from = Math.ceil(first / EVERY), to = Math.floor((first + PIECES - 4) / EVERY);
    for (const [n, row] of this.rows) {
      if (n >= from && n <= to) continue;
      for (const { object } of row) object.removeFromParent();
      this.rows.delete(n);
    }
    for (let n = from; n <= to; n++) {
      if (this.rows.has(n)) continue;
      const frame = frameAt(n * EVERY), { drop } = tunnelAt(n * EVERY);
      this.rows.set(n, propsIn(n).flatMap((prop) => {
        const model = this.models.get(prop.model);
        if (!model) return [];
        const object = clone(model);
        const y = frame.y - drop + prop.up;
        object.position.set(frame.x + Math.cos(frame.yaw) * prop.side, y, frame.z - Math.sin(frame.yaw) * prop.side);
        // A pipe opens over the rails; the rest stand as they like.
        object.rotation.y = prop.model === "sewer-pipe" ? frame.yaw - Math.sign(prop.side) * (Math.PI / 2) : prop.turn;
        object.scale.setScalar(prop.scale);
        this.scene.add(object);
        return [{ object, prop, y }];
      }));
    }
  }

  /** What moves by itself, +dt+ of its own seconds later. */
  private stir(dt: number): void {
    this.clock += dt;
    for (const row of this.rows.values()) for (const { object, prop, y } of row) {
      if (prop.does === "bob") {
        object.position.y = y + Math.sin(this.clock * 2 + prop.turn * 3) * 0.14;
        object.rotation.z = Math.sin(this.clock * 1.4 + prop.turn) * 0.1;
      } else if (prop.does === "spin") object.rotation.y = prop.turn + this.clock * 1.6;
      else if (prop.does === "drift") object.position.y = y + Math.sin(this.clock * 0.6 + prop.turn) * 0.5;
    }
  }

  /** The air of the zone ahead; and dimmer while you sleep. */
  private lightUp(d: number): void {
    const { from, to, t } = tunnelAt(d + 12);
    const dim = 1 - this.looked * 0.55;
    mixed(this.fog.color, from, to, t, "air").multiplyScalar(dim);
    (this.scene.background as Color).copy(this.fog.color);
    this.sky.intensity = 1.5 * dim;
    this.glow.intensity = 0.7 * dim;
    this.lamp.intensity = 26 * dim;
  }

  /** From behind and over the front car; or, while you sleep, from over your bed. */
  private look(d: number): void {
    const back = frameAt(d - 3.7), ahead = frameAt(d + 4.5);
    const bed = this.sleeper.position;
    const right = new Vector3(-Math.cos(back.yaw), 0, Math.sin(back.yaw));
    const u = this.looked * this.looked * (3 - 2 * this.looked);
    const eye = new Vector3(back.x, back.y + 2.6, back.z).addScaledVector(right, 0.55);
    const over = bed.clone().add(new Vector3(0, 2.5, 0)).addScaledVector(right, 1.3);
    this.camera.position.lerpVectors(eye, over, u);
    this.camera.lookAt(new Vector3(ahead.x, ahead.y + 0.9, ahead.z).lerp(bed.clone().add(new Vector3(0, 0.45, 0)), u));
    this.lamp.position.copy(this.front.position).lerp(bed, u).add(new Vector3(0, 2.4, 0.5));
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = this.camera.aspect < 1 ? 70 : 58;
    this.camera.updateProjectionMatrix();
  }
}

const towards = (from: number, to: number, step: number): number => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));

const mixed = (into: Color, from: Zone, to: Zone, t: number, what: "wall" | "floor" | "air"): Color => into.set(from[what]).lerp(new Color(to[what]), t);

const turnOf = ({ pitch, yaw, roll }: Frame, into = new Quaternion()): Quaternion => into.setFromEuler(new Euler(-pitch, yaw, roll, "YXZ"));

function place(car: Object3D, frame: Frame): void {
  turnOf(frame, car.quaternion);
  car.position.set(frame.x, frame.y, frame.z).addScaledVector(new Vector3(0, 1, 0).applyQuaternion(car.quaternion), ON_RAILS);
}

/** As many of +geometry+ as there are pieces of track, each its own colour (unless it has a +material+). */
function slices(geometry: BufferGeometry, material: Material = new MeshLambertMaterial({ side: DoubleSide, flatShading: true, vertexColors: geometry.hasAttribute("color") })): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, PIECES);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false; // it's always round the train
  return mesh;
}

/** One unit of tunnel: half a circle, its facets a little lighter and darker, like stones. */
function wallSlice(): BufferGeometry {
  const slice = new CylinderGeometry(1, 1, 1, 14, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).toNonIndexed();
  const corners = slice.getAttribute("position").count;
  const colours = new Float32Array(corners * 3);
  for (let i = 0; i < corners; i++) colours.fill(0.84 + chance(Math.floor(i / 6), 7) * 0.24, i * 3, i * 3 + 3);
  slice.setAttribute("color", new BufferAttribute(colours, 3));
  return slice;
}
