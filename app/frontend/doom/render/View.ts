import {
  Color, Fog, PerspectiveCamera, Raycaster, Scene, Sprite, SpriteMaterial, SRGBColorSpace, Vector2, Vector3, VideoTexture,
  WebGLRenderer, type Texture,
} from "three";
import { pictureImage, type Graphics } from "../core/Graphics";
import type { Level } from "../core/Level";
import type { SectorShapes } from "../core/SectorShapes";
import type { Specials } from "../core/Specials";
import { LevelMesh } from "./LevelMesh";
import { spriteTexture } from "./SpriteTexture";

/** Rows of pixels the world is drawn at, then scaled up crisply: Doom's chunky look. */
const ROWS = 240;
const FOV = 74;
const LABEL_RANGE = 1200;

/** One sprite to draw this frame: a thing, a person, a dart. */
export interface Billboard {
  /** Stable between frames ("thing:3", "person:robin"). */
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly lump: string;
  readonly flip: boolean;
  /** A character's colours (green index => index), for people. */
  readonly translation?: ReadonlyMap<number, number>;
  readonly translationKey?: string;
  /** A name shown over it, for people. */
  readonly label?: string;
  /** Someone you can click (to call). */
  readonly pickable?: boolean;
  /** Their camera, shown on a screen over their head while in a call with you. */
  readonly video?: HTMLVideoElement | null;
  /** Drawn a little see-through (knocked out, reduced motion stand-ins). */
  readonly opacity?: number;
}

interface Shown {
  sprite: Sprite;
  label: HTMLElement | null;
  screen: Sprite | null;
  videoFor: HTMLVideoElement | null;
}

/**
 * Draws a level in first person with three.js (imperative shell): the
 * level's meshes, billboards for things and people, names over people,
 * and the weapon you hold.
 */
export class View {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 4 / 3, 4, 8192);
  private readonly mesh: LevelMesh;
  private readonly textures = new Map<string, { texture: Texture; width: number; height: number; left: number; top: number } | null>();
  private readonly shown = new Map<string, Shown>();
  private readonly labels: HTMLElement;
  private readonly weapon: HTMLCanvasElement;
  private weaponLump: string | null = null;

  constructor(private readonly root: HTMLElement, private readonly graphics: Graphics, private readonly level: Level,
              private readonly shapes: SectorShapes, private readonly specials: Specials) {
    this.renderer = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.setPixelRatio(1);
    this.canvas = this.renderer.domElement;
    this.canvas.className = "dm-view";
    this.scene.background = new Color(0x000000);
    this.scene.fog = new Fog(0x000000, 256, 2400); // Doom's light fades into the distance
    this.camera.rotation.order = "YXZ";
    this.mesh = new LevelMesh(level, shapes, graphics, specials);
    this.scene.add(this.mesh.group);
    this.labels = document.createElement("div");
    this.labels.className = "dm-labels";
    this.labels.setAttribute("aria-hidden", "true"); // the player list says who's here
    this.weapon = document.createElement("canvas");
    this.weapon.className = "dm-weapon";
    this.weapon.setAttribute("aria-hidden", "true");
    this.weapon.hidden = true;
    root.prepend(this.canvas, this.labels, this.weapon);
    new ResizeObserver(() => this.resize()).observe(root);
    this.resize();
  }

  /** The eye: where it is (map units; z is height) and which way it looks (Doom's angle). */
  look(x: number, y: number, eye: number, angle: number): void {
    this.camera.position.set(x, eye, -y);
    this.camera.rotation.y = angle - Math.PI / 2;
  }

  /** Draws a frame: moved sectors redrawn, then the billboards. */
  draw(billboards: readonly Billboard[]): void {
    this.mesh.update(this.specials.changed);
    const seen = new Set<string>();
    for (const b of billboards) {
      seen.add(b.key);
      this.place(b);
    }
    for (const [key, shown] of this.shown) {
      if (seen.has(key)) continue;
      this.scene.remove(shown.sprite);
      if (shown.screen) this.scene.remove(shown.screen);
      shown.label?.remove();
      this.shown.delete(key);
    }
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
  }

  /** The pickable billboard under a point on the screen, by key. */
  pick(clientX: number, clientY: number): string | null {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const candidates = [...this.shown].filter(([, s]) => s.sprite.userData.pickable).map(([, s]) => s.sprite);
    const hit = ray.intersectObjects(candidates, false)[0];
    return hit ? (hit.object.userData.key as string) : null;
  }

  /** The weapon held, drawn at the bottom of the view (a sprite lump such as PISGA0), or null for none. */
  holding(lump: string | null): void {
    if (lump === this.weaponLump) return;
    this.weaponLump = lump;
    const picture = lump ? this.graphics.spritePicture(lump) : null;
    this.weapon.hidden = !picture;
    if (!picture) return;
    const image = pictureImage(picture, this.graphics.colors);
    this.weapon.width = image.width;
    this.weapon.height = image.height;
    this.weapon.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(image.rgba), image.width, image.height), 0, 0);
    this.resize();
  }

  private place(b: Billboard): void {
    const art = this.art(b);
    if (!art) return;
    let shown = this.shown.get(b.key);
    if (!shown) {
      const sprite = new Sprite(new SpriteMaterial({ alphaTest: 0.5, fog: true }));
      sprite.userData.key = b.key;
      this.scene.add(sprite);
      shown = { sprite, label: null, screen: null, videoFor: null };
      this.shown.set(b.key, shown);
    }
    const { sprite } = shown;
    sprite.userData.pickable = b.pickable === true;
    const material = sprite.material as SpriteMaterial;
    if (material.map !== art.texture) {
      material.map = art.texture;
      material.needsUpdate = true;
    }
    const sector = this.shapes.sectorAt(b.x, b.y);
    const light = sector >= 0 ? Math.max(0.15, this.level.sectors[sector].light / 255) : 1;
    material.color.setScalar(light);
    material.opacity = b.opacity ?? 1;
    material.transparent = (b.opacity ?? 1) < 1;
    sprite.scale.set(art.width, art.height, 1);
    sprite.center.set(b.flip ? 1 - art.left / art.width : art.left / art.width, 1 - art.top / art.height);
    sprite.position.set(b.x, b.z, -b.y);

    if (b.label && !shown.label) {
      shown.label = document.createElement("div");
      shown.label.className = "dm-label";
      this.labels.append(shown.label);
    }
    if (shown.label) {
      shown.label.textContent = b.label ?? "";
      shown.label.dataset.x = String(b.x);
      shown.label.dataset.y = String(b.y);
      shown.label.dataset.z = String(b.z + art.top + 8);
    }
    this.placeScreen(shown, b, art.top);
  }

  /** Someone's camera on a little screen over their head, while you're in a call with them. */
  private placeScreen(shown: Shown, b: Billboard, top: number): void {
    const video = b.video && b.video.srcObject ? b.video : null;
    if (video !== shown.videoFor) {
      if (shown.screen) {
        this.scene.remove(shown.screen);
        (shown.screen.material as SpriteMaterial).map?.dispose();
      }
      shown.screen = null;
      shown.videoFor = video;
      if (video) {
        const texture = new VideoTexture(video);
        texture.colorSpace = SRGBColorSpace;
        shown.screen = new Sprite(new SpriteMaterial({ map: texture, fog: true }));
        this.scene.add(shown.screen);
      }
    }
    if (shown.screen && video) {
      const aspect = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 4 / 3;
      shown.screen.scale.set(28 * aspect, 28, 1);
      shown.screen.center.set(0.5, 0);
      shown.screen.position.set(b.x, b.z + top + 20, -b.y);
    }
  }

  private art(b: Billboard) {
    const key = `${b.lump}:${b.flip}:${b.translationKey ?? ""}`;
    if (!this.textures.has(key)) {
      const picture = this.graphics.spritePicture(b.lump);
      if (!picture) this.textures.set(key, null);
      else {
        const texture = spriteTexture(pictureImage(picture, this.graphics.colors, b.translation), b.flip);
        this.textures.set(key, { texture, width: picture.width, height: picture.height, left: picture.left, top: picture.top });
      }
    }
    return this.textures.get(key)!;
  }

  private placeLabels(): void {
    const width = this.root.clientWidth;
    const height = this.root.clientHeight;
    const v = new Vector3();
    for (const label of this.labels.children as HTMLCollectionOf<HTMLElement>) {
      const x = Number(label.dataset.x), y = Number(label.dataset.y), z = Number(label.dataset.z);
      v.set(x, z, -y);
      const distance = v.distanceTo(this.camera.position);
      v.project(this.camera);
      const visible = v.z < 1 && distance < LABEL_RANGE && Math.abs(v.x) <= 1.1 && Math.abs(v.y) <= 1.1;
      label.hidden = !visible;
      if (visible) label.style.transform = `translate(${((v.x + 1) / 2) * width}px, ${((1 - v.y) / 2) * height}px) translate(-50%, -100%)`;
    }
  }

  private resize(): void {
    const width = Math.max(1, this.root.clientWidth);
    const height = Math.max(1, this.root.clientHeight);
    const scale = Math.max(1, height / ROWS);
    this.renderer.setSize(Math.ceil(width / scale), Math.ceil(height / scale), false);
    this.camera.aspect = width / height;
    // Keep Doom's horizontal view on wide screens; show more above and below on tall ones.
    this.camera.fov = width / height >= 4 / 3 ? FOV : (2 * Math.atan(Math.tan((FOV * Math.PI) / 360) * (4 / 3) * (height / width)) * 180) / Math.PI;
    this.camera.updateProjectionMatrix();
    if (this.weapon.width) {
      const s = Math.floor(scale * 1.2) || 1;
      this.weapon.style.width = `${this.weapon.width * s}px`;
      this.weapon.style.height = `${this.weapon.height * s}px`;
    }
  }
}
