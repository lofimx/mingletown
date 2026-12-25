import {
  AmbientLight, Box3, DirectionalLight, HemisphereLight, OrthographicCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from "three";
import type { ModelLibrary } from "../../../framework/three/ModelLibrary";

const SIZE = 128;
const VIEW = new Vector3(1, 0.9, 1).normalize();

/**
 * Small pictures of palette models, rendered one at a time with a single
 * offscreen renderer from the same isometric angle as the game, then cached
 * as data URLs.
 */
export class Thumbnails {
  private renderer: WebGLRenderer | null = null;
  private readonly cache = new Map<string, Promise<string>>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly library: ModelLibrary) {}

  get(key: string): Promise<string> {
    let url = this.cache.get(key);
    if (!url) {
      url = this.queue.then(() => this.render(key));
      this.queue = url.catch(() => undefined);
      this.cache.set(key, url);
    }
    return url;
  }

  private async render(key: string): Promise<string> {
    const { object } = await this.library.instance(key);
    const renderer = this.renderer ??= makeRenderer();
    const scene = new Scene();
    scene.add(new HemisphereLight("#ffffff", "#8a9a7a", 1.6), new AmbientLight("#ffffff", 0.5));
    const sun = new DirectionalLight("#fff6e0", 2);
    sun.position.set(4, 8, 2);
    scene.add(sun, object);

    const box = new Box3().setFromObject(object);
    const center = box.getCenter(new Vector3());
    const radius = Math.max(box.getSize(new Vector3()).length() / 2, 0.3);
    const camera = new OrthographicCamera(-radius, radius, radius, -radius, 0.1, 100);
    camera.position.copy(center).addScaledVector(VIEW, 20);
    camera.lookAt(center);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL("image/png");
  }
}

function makeRenderer(): WebGLRenderer {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.setSize(SIZE, SIZE, false);
  return renderer;
}
