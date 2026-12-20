import type { Vec2 } from "../../framework/grid/types";
import { Camera, defaultZoom } from "../core/Camera";
import { drawOrder } from "../core/DepthOrder";
import { TILE_PX, sourceOf, type TileMap, type TileObject, type TileRef } from "../core/TileMap";

/** A character to draw: where, which tile, mirrored or not, and the name above it. */
export interface Figure {
  readonly z: number;
  readonly x: number;
  readonly tile: TileRef;
  readonly flip: boolean;
  readonly name: string;
  readonly self: boolean;
  /** Tile pixels to lift the sprite by (the walking hop). */
  readonly hop: number;
  /** Outlined: clicking would call them (or join their call). */
  readonly highlighted?: boolean;
  /** Hearts to show over them (in a fight, while hurt), out of MAX_HEARTS. */
  readonly hearts?: number | null;
  /** The weapon they hold, drawn small at their side, or null. */
  readonly weapon?: TileRef | null;
}

/** A line between two players on a call together (visible to everyone). */
export interface CallLine {
  readonly from: Vec2;
  readonly to: Vec2;
}

/** What changes on the map for a moment: open containers, finds (coins, weapons) rising from them, and flying arrows. */
export interface Scene {
  /** Objects drawn as another tile for now (a chest, open). */
  readonly swaps: ReadonlyMap<TileObject, TileRef>;
  /** Tiles to draw over cells, lifted by +rise+ tiles. */
  readonly rising: readonly { readonly tile: TileRef; readonly x: number; readonly z: number; readonly rise: number; readonly alpha: number }[];
  /** Arrows to draw over cells, turned to +heading+ (x grows with sin, z with cos), lifted by +lift+ tiles. */
  readonly arrows?: readonly { readonly x: number; readonly z: number; readonly heading: number; readonly lift: number; readonly alpha: number }[];
}

const NO_SCENE: Scene = { swaps: new Map(), rising: [] };
const ARROW: TileRef = { pack: "town", index: 119 }; // drawn pointing up and right
const ARROW_SIZE = 0.8; // of a tile
const WEAPON_SIZE = 0.6; // of a tile
const HEART: TileRef = { pack: "battle", index: 195 };
const MAX_HEARTS = 5;

interface Sprite {
  readonly x: number;
  readonly z: number;
  readonly draw: () => void;
}

const OUTSIDE = "#20232a"; // around the map, when it's smaller than the screen
const ACCENT = "#1f6fd1";
const CALL_LINE = "#ffd23f";

/** Loads each pack's sprite sheet once. */
export async function loadSheets(assetsUrl: string, packs: readonly string[]): Promise<Map<string, HTMLImageElement>> {
  const entries = await Promise.all(packs.map(async (pack) => {
    const image = new Image();
    image.src = `${assetsUrl}/${pack}/tilemap.png`;
    await image.decode();
    return [pack, image] as const;
  }));
  return new Map(entries);
}

/**
 * Draws a Kenney Tiny map with Canvas 2D: ground and flat objects, then
 * standing objects and characters back to front, then overhead objects, then
 * names (drawOrder). Every tile pixel is a whole number of device
 * pixels (no smoothing), so the art stays crisp at any zoom.
 */
export class TileView {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly labels: HTMLElement;
  private readonly portalButtons: { el: HTMLElement; at: Vec2 }[] = [];
  private camera: Camera | null = null;
  zoom: number;

  constructor(root: HTMLElement, private sheets: ReadonlyMap<string, HTMLImageElement>) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "kt-canvas";
    this.labels = document.createElement("div");
    this.labels.className = "kt-labels";
    root.prepend(this.canvas, this.labels);
    this.ctx = this.canvas.getContext("2d")!;
    this.zoom = defaultZoom(window.innerWidth);
  }

  /**
   * Matches the canvas's pixels to its size on screen. Checked every frame, so
   * window resizes, browser zoom (device pixel ratio) and late CSS all apply.
   */
  private fit(): void {
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const height = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  }

  /** Device pixels per tile pixel: the zoom, rounded so tiles stay whole-pixel squares. */
  private get scale(): number {
    return Math.max(1, Math.round(this.zoom * (window.devicePixelRatio || 1)));
  }

  /** Sheets for packs the map didn't use before (it was edited). */
  setSheets(sheets: ReadonlyMap<string, HTMLImageElement>): void {
    this.sheets = sheets;
  }

  /** A floating button over a map cell (portals). */
  addButton(el: HTMLElement, at: Vec2): void {
    this.labels.append(el);
    this.portalButtons.push({ el, at });
  }

  /** Removes every floating button (the map changed). */
  clearButtons(): void {
    for (const { el } of this.portalButtons) el.remove();
    this.portalButtons.length = 0;
  }

  /** The grid position under a pointer, if the map has been drawn. */
  gridAt(clientX: number, clientY: number): Vec2 | null {
    if (!this.camera) return null;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    return this.camera.toGrid((clientX - rect.left) * dpr, (clientY - rect.top) * dpr);
  }

  draw(map: TileMap, focus: Vec2, figures: readonly Figure[], lines: readonly CallLine[] = [], time = 0, scene: Scene = NO_SCENE): void {
    this.fit();
    const ctx = this.ctx;
    const camera = Camera.of(this.canvas, map, this.scale, focus);
    this.camera = camera;
    const T = camera.tilePx;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = OUTSIDE;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    for (const g of map.ground) this.tile(g.tile, camera.originX + g.x * T, camera.originY + g.z * T, T);

    const objects = map.objects.map((o) => ({
      x: o.x, z: o.z, layer: o.layer, draw: () => this.tile(scene.swaps.get(o) ?? o.tile, camera.originX + o.x * T, camera.originY + o.z * T, T),
    }));
    const people: Sprite[] = figures.map((f) => ({ x: f.x, z: f.z, draw: () => this.figure(f, camera) }));
    for (const sprite of drawOrder(objects, people)) sprite.draw();
    this.callLines(lines, camera, time);
    for (const item of scene.rising) {
      ctx.save();
      ctx.globalAlpha = item.alpha;
      this.tile(item.tile, camera.originX + item.x * T, camera.originY + (item.z - item.rise) * T, T);
      ctx.restore();
    }
    for (const arrow of scene.arrows ?? []) this.arrow(arrow, camera);
    for (const f of figures) this.nameTag(f, camera);
    for (const f of figures) if (f.hearts != null) this.hearts(f, f.hearts, camera);

    const dpr = window.devicePixelRatio || 1;
    for (const { el, at } of this.portalButtons) {
      const p = camera.toScreen(at);
      el.style.transform = `translate(${p.x / dpr}px, ${(p.y - T / 2) / dpr}px) translate(-50%, -100%)`;
    }
  }

  /** Pulsing dashed lines between players on a call together (still, with reduced motion: time stays 0). */
  private callLines(lines: readonly CallLine[], camera: Camera, time: number): void {
    if (!lines.length) return;
    const ctx = this.ctx;
    const dash = Math.max(4, camera.scale * 3);
    ctx.save();
    ctx.strokeStyle = CALL_LINE;
    ctx.lineWidth = Math.max(2, camera.scale * 1.5);
    ctx.lineCap = "round";
    ctx.setLineDash([dash, dash]);
    ctx.lineDashOffset = -time / 40;
    for (const line of lines) {
      const a = camera.toScreen(line.from);
      const b = camera.toScreen(line.to);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** An arrow, centred on its cell position and turned along its heading. */
  private arrow(a: NonNullable<Scene["arrows"]>[number], camera: Camera): void {
    const image = this.arrowImage();
    if (!image) return;
    const T = camera.tilePx;
    const size = T * ARROW_SIZE;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = a.alpha;
    ctx.translate(camera.originX + (a.x + 0.5) * T, camera.originY + (a.z + 0.5 - a.lift) * T);
    ctx.rotate(Math.atan2(Math.cos(a.heading), Math.sin(a.heading)) + Math.PI / 4);
    ctx.drawImage(image, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  /** The arrow tile on its own (turned straight from the sheet, its neighbours' edges would show). */
  private arrowImage(): HTMLCanvasElement | null {
    if (this.arrowCut) return this.arrowCut;
    const sheet = this.sheets.get(ARROW.pack);
    if (!sheet) return null;
    const cut = document.createElement("canvas");
    cut.width = cut.height = TILE_PX;
    const { sx, sy } = sourceOf(ARROW);
    cut.getContext("2d")?.drawImage(sheet, sx, sy, TILE_PX, TILE_PX, 0, 0, TILE_PX, TILE_PX);
    return (this.arrowCut = cut);
  }

  private arrowCut: HTMLCanvasElement | null = null;

  private tile(tile: TileRef, dx: number, dy: number, size: number): void {
    const sheet = this.sheets.get(tile.pack);
    if (!sheet) return;
    if (dx + size < 0 || dy + size < 0 || dx > this.canvas.width || dy > this.canvas.height) return;
    const { sx, sy } = sourceOf(tile);
    this.ctx.drawImage(sheet, sx, sy, TILE_PX, TILE_PX, dx, dy, size, size);
  }

  private figure(f: Figure, camera: Camera): void {
    const ctx = this.ctx;
    const T = camera.tilePx;
    const centre = camera.toScreen(f);
    const left = Math.round(centre.x - T / 2);
    const top = Math.round(centre.y - T / 2 - f.hop * camera.scale);
    if (f.highlighted) {
      // Someone you can call: a square around them, with the pointer cursor.
      ctx.strokeStyle = CALL_LINE;
      ctx.lineWidth = Math.max(2, camera.scale);
      ctx.strokeRect(left - camera.scale, top - camera.scale, T + 2 * camera.scale, T + 2 * camera.scale);
    }
    if (f.self) {
      // A ring at your feet: which one is you, without relying on colour alone.
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = Math.max(2, camera.scale);
      ctx.beginPath();
      ctx.ellipse(centre.x, centre.y + T * 0.38, T * 0.4, T * 0.14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    this.mirrored(f.tile, left, top, T, f.flip);
    if (f.weapon) {
      // Held at their side, the way they face: small, mirrored with them.
      const size = Math.round(T * WEAPON_SIZE);
      const x = f.flip ? left - Math.round(T * 0.2) : left + T - size + Math.round(T * 0.2);
      this.mirrored(f.weapon, x, top + Math.round(T * 0.35), size, f.flip);
    }
  }

  private mirrored(tile: TileRef, left: number, top: number, size: number, flip: boolean): void {
    if (!flip) {
      this.tile(tile, left, top, size);
      return;
    }
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(left + size, top);
    ctx.scale(-1, 1);
    this.tile(tile, 0, 0, size);
    ctx.restore();
  }

  /** A row of hearts over the name tag: full ones, then faded empty ones. */
  private hearts(f: Figure, hearts: number, camera: Camera): void {
    const dpr = window.devicePixelRatio || 1;
    const size = Math.max(8, Math.round(camera.tilePx * 0.4));
    const centre = camera.toScreen(f);
    const top = Math.round(centre.y - camera.tilePx / 2 - f.hop * camera.scale - 22 * dpr - size);
    const left = Math.round(centre.x - (size * MAX_HEARTS) / 2);
    for (let i = 0; i < MAX_HEARTS; i++) {
      this.ctx.save();
      this.ctx.globalAlpha = i < hearts ? 1 : 0.3;
      this.tile(HEART, left + i * size, top, size);
      this.ctx.restore();
    }
  }

  private nameTag(f: Figure, camera: Camera): void {
    const ctx = this.ctx;
    const dpr = window.devicePixelRatio || 1;
    const centre = camera.toScreen(f);
    const font = Math.round(12 * dpr);
    ctx.font = `600 ${font}px system-ui, sans-serif`;
    const width = ctx.measureText(f.name).width + 10 * dpr;
    const height = font + 6 * dpr;
    const x = Math.round(centre.x - width / 2);
    const y = Math.round(centre.y - camera.tilePx / 2 - f.hop * camera.scale - height - 2 * dpr);
    ctx.fillStyle = f.self ? ACCENT : "rgba(0, 0, 0, 0.65)";
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 5 * dpr);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(f.name, centre.x, y + height / 2);
  }
}
