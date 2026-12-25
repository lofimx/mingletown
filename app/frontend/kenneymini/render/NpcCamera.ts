import { AnimationMixer, Box3, Color, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from "three";
import type { ModelLibrary } from "../../framework/three/ModelLibrary";

const WIDTH = 320;
const HEIGHT = 240;
const FPS = 24;
const FRAMING = 0.72; // look at this far up the model: its face (Kenney's characters are mostly head)
const DISTANCE = 1.25; // model heights away: head and shoulders

/**
 * A pretend camera on someone who isn't a person (Security): their model,
 * idling, head and shoulders, drawn in a small offscreen scene and handed
 * over as a video stream (canvas.captureStream) for a call tile
 * (CallSession#talkTo). Nothing is sent anywhere.
 */
export class NpcCamera {
  private constructor(
    readonly stream: MediaStream,
    private readonly renderer: WebGLRenderer,
    private readonly scene: Scene,
    private readonly camera: PerspectiveCamera,
    private readonly mixer: AnimationMixer,
  ) {}

  /** +key+: the model ("characters/character-male-c"). */
  static async create(library: ModelLibrary, key: string): Promise<NpcCamera> {
    const { object, animations } = await library.instance(key);
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const renderer = new WebGLRenderer({ canvas, antialias: true });
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.setSize(WIDTH, HEIGHT, false);

    const scene = new Scene();
    scene.background = new Color("#cfe0ea");
    scene.add(new HemisphereLight("#ffffff", "#8a9a7a", 1.8));
    const light = new DirectionalLight("#fff6e0", 2);
    light.position.set(1, 2, 3);
    scene.add(light, object);

    const mixer = new AnimationMixer(object);
    const idle = animations.find((a) => a.name === "idle");
    if (idle) mixer.clipAction(idle).play();
    mixer.update(0); // posed, not a T-pose

    // Characters face +z: the camera stands in front of them.
    const box = new Box3().setFromObject(object);
    const height = box.max.y - box.min.y || 1;
    const face = new Vector3(0, box.min.y + height * FRAMING, 0);
    const camera = new PerspectiveCamera(30, WIDTH / HEIGHT, 0.01, 50);
    camera.position.set(0, face.y, height * DISTANCE);
    camera.lookAt(face);

    const npc = new NpcCamera(canvas.captureStream(FPS), renderer, scene, camera, mixer);
    npc.update(0, true);
    return npc;
  }

  /** Each frame: idle on (unless +still+, for reduced motion) and draw. */
  update(dt: number, still: boolean): void {
    if (!still) this.mixer.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    for (const track of this.stream.getTracks()) track.stop();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
