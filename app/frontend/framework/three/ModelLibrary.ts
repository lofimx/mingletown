import { AnimationClip, Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

interface Loaded {
  scene: Object3D;
  animations: AnimationClip[];
}

/** Loads each GLB once (from assetsUrl/<key>.glb) and hands out clones. Keys are paths without ".glb", e.g. "pack/model". */
export class ModelLibrary {
  private readonly loader = new GLTFLoader();
  private readonly cache = new Map<string, Promise<Loaded>>();

  constructor(private readonly assetsUrl: string) {}

  load(key: string): Promise<Loaded> {
    let entry = this.cache.get(key);
    if (!entry) {
      entry = this.loader.loadAsync(`${this.assetsUrl}/${key}.glb`).then((gltf) => {
        gltf.scene.traverse((o) => {
          o.castShadow = true;
          o.receiveShadow = true;
        });
        return { scene: gltf.scene, animations: gltf.animations };
      });
      this.cache.set(key, entry);
    }
    return entry;
  }

  async preload(keys: readonly string[]): Promise<void> {
    await Promise.all(keys.map((k) => this.load(k)));
  }

  /** A fresh copy (skeleton-aware, so animated characters work independently). */
  async instance(key: string): Promise<{ object: Object3D; animations: AnimationClip[] }> {
    const { scene, animations } = await this.load(key);
    return { object: cloneSkinned(scene), animations };
  }
}
