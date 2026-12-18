import { drawOrder } from "../core/DepthOrder";
import { TILE_PX, parseTile, sourceOf } from "../core/TileMap";
import type { Cell, EditableTiles, StampShape } from "./core/EditableTiles";

const OUTSIDE = "#20232a";
const GRID = "rgba(255, 255, 255, 0.18)";
const CURSOR = "#ffd23f";
const HOVER = "rgba(255, 255, 255, 0.7)";
const SPAWN = "#2f9e62";
const PORTAL = "#1f6fd1";
const MIN_ZOOM = 1;
const MAX_ZOOM = 8;

/** What to draw over the map: the cursor, the pointer's cell and a preview of what a tap would place. */
export interface Overlay {
  readonly cursor: Cell;
  readonly hover: Cell | null;
  readonly preview: { readonly at: Cell; readonly shape: StampShape } | null;
}

/**
 * The editor's Canvas 2D view of a Kenney Tiny map: tiles, a grid, the spawn
 * point and portals, the cursor and a ghost of the brush. Pans and zooms in
 * whole tile pixels so the art stays crisp.
 */
export class EditorView {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private sheets: ReadonlyMap<string, HTMLImageElement> = new Map();
  /** Device pixels per tile pixel. */
  private zoom: number;
  /** Where the map's top-left corner is, in device pixels. */
  private origin = { x: 0, y: 0 };
  private centred = false;

  constructor(stage: HTMLElement) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "kt-editor__canvas";
    stage.prepend(this.canvas);
    this.ctx = this.canvas.getContext("2d")!;
    this.zoom = Math.max(2, Math.round(2 * (window.devicePixelRatio || 1)));
  }

  setSheets(sheets: ReadonlyMap<string, HTMLImageElement>): void {
    this.sheets = sheets;
  }

  private get dpr(): number {
    return window.devicePixelRatio || 1;
  }

  private get tile(): number {
    return TILE_PX * this.zoom;
  }

  private fit(): void {
    const width = Math.max(1, Math.round(this.canvas.clientWidth * this.dpr));
    const height = Math.max(1, Math.round(this.canvas.clientHeight * this.dpr));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  }

  /** Centres the map (once it's first drawn, and on request). */
  centre(map: EditableTiles): void {
    this.fit();
    this.origin = {
      x: Math.round((this.canvas.width - map.width * this.tile) / 2),
      y: Math.round((this.canvas.height - map.height * this.tile) / 2),
    };
    this.centred = true;
  }

  /** Keeps a cell on screen (the keyboard cursor). */
  reveal(cell: Cell): void {
    const T = this.tile;
    const margin = T;
    const left = this.origin.x + cell.x * T;
    const top = this.origin.y + cell.z * T;
    if (left < margin) this.origin.x += margin - left;
    if (left + T > this.canvas.width - margin) this.origin.x -= left + T - (this.canvas.width - margin);
    if (top < margin) this.origin.y += margin - top;
    if (top + T > this.canvas.height - margin) this.origin.y -= top + T - (this.canvas.height - margin);
  }

  pan(fromX: number, fromY: number, toX: number, toY: number): void {
    this.origin.x += Math.round((toX - fromX) * this.dpr);
    this.origin.y += Math.round((toY - fromY) * this.dpr);
  }

  /** Zooms by whole steps around a screen point (the canvas centre by default). */
  zoomBy(steps: number, clientX?: number, clientY?: number): void {
    const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.zoom + steps));
    if (zoom === this.zoom) return;
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX === undefined ? this.canvas.width / 2 : (clientX - rect.left) * this.dpr;
    const py = clientY === undefined ? this.canvas.height / 2 : (clientY - rect.top) * this.dpr;
    const scale = zoom / this.zoom;
    this.origin = { x: Math.round(px - (px - this.origin.x) * scale), y: Math.round(py - (py - this.origin.y) * scale) };
    this.zoom = zoom;
  }

  /** The cell under a screen point (it may be outside the map). */
  cellAt(clientX: number, clientY: number): Cell {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: Math.floor(((clientX - rect.left) * this.dpr - this.origin.x) / this.tile),
      z: Math.floor(((clientY - rect.top) * this.dpr - this.origin.y) / this.tile),
    };
  }

  draw(map: EditableTiles, overlay: Overlay, portalLabel: (slug: string) => string): void {
    this.fit();
    if (!this.centred) this.centre(map);
    const ctx = this.ctx;
    const T = this.tile;
    const { x: ox, y: oy } = this.origin;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = OUTSIDE;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.fillStyle = "#3a3f4b"; // cells with no ground
    ctx.fillRect(ox, oy, map.width * T, map.height * T);

    // As in the world (drawOrder): flat objects, then standing ones row by row, then overhead ones.
    const { ground, objects } = map.layers();
    for (const g of ground) this.drawTile(g.tile, ox + g.x * T, oy + g.z * T);
    for (const o of drawOrder(objects, [])) this.drawTile(o.tile, ox + o.x * T, oy + o.z * T);

    if (overlay.preview) {
      ctx.globalAlpha = 0.6;
      overlay.preview.shape.rows.forEach((row, dz) => row.forEach((tile, dx) => {
        const x = overlay.preview!.at.x + dx;
        const z = overlay.preview!.at.z + dz;
        if (tile && map.inBounds(x, z)) this.drawTile(tile, ox + x * T, oy + z * T);
      }));
      ctx.globalAlpha = 1;
    }

    // The grid.
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= map.width; x++) {
      ctx.moveTo(ox + x * T + 0.5, oy);
      ctx.lineTo(ox + x * T + 0.5, oy + map.height * T);
    }
    for (let z = 0; z <= map.height; z++) {
      ctx.moveTo(ox, oy + z * T + 0.5);
      ctx.lineTo(ox + map.width * T, oy + z * T + 0.5);
    }
    ctx.stroke();

    // Spawn: a green ring; portals: a blue square with their label.
    const line = Math.max(2, this.zoom);
    ctx.lineWidth = line;
    ctx.strokeStyle = SPAWN;
    ctx.beginPath();
    ctx.arc(ox + (map.spawn.x + 0.5) * T, oy + (map.spawn.z + 0.5) * T, T * 0.38, 0, Math.PI * 2);
    ctx.stroke();
    const font = Math.round(11 * this.dpr);
    ctx.font = `700 ${font}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    for (const p of map.allPortals()) {
      const x = ox + p.x * T;
      const y = oy + p.z * T;
      ctx.strokeStyle = PORTAL;
      ctx.strokeRect(x + line / 2, y + line / 2, T - line, T - line);
      const text = `→ ${p.label || portalLabel(p.to)}`;
      const width = ctx.measureText(text).width + 8 * this.dpr;
      ctx.fillStyle = PORTAL;
      ctx.fillRect(x + T / 2 - width / 2, y - font - 4 * this.dpr, width, font + 4 * this.dpr);
      ctx.fillStyle = "#fff";
      ctx.fillText(text, x + T / 2, y - 2 * this.dpr);
    }

    if (overlay.hover && map.inBounds(overlay.hover.x, overlay.hover.z)) {
      ctx.strokeStyle = HOVER;
      ctx.lineWidth = Math.max(1, this.zoom / 2);
      ctx.strokeRect(ox + overlay.hover.x * T, oy + overlay.hover.z * T, T, T);
    }
    ctx.strokeStyle = CURSOR;
    ctx.lineWidth = line;
    ctx.setLineDash([line * 2, line]);
    ctx.strokeRect(ox + overlay.cursor.x * T - line / 2, oy + overlay.cursor.z * T - line / 2, T + line, T + line);
    ctx.setLineDash([]);
  }

  private drawTile(ref: string, dx: number, dy: number): void {
    const T = this.tile;
    if (dx + T < 0 || dy + T < 0 || dx > this.canvas.width || dy > this.canvas.height) return;
    const tile = parseTile(ref);
    const sheet = this.sheets.get(tile.pack);
    if (!sheet) return;
    const { sx, sy } = sourceOf(tile);
    this.ctx.drawImage(sheet, sx, sy, TILE_PX, TILE_PX, dx, dy, T, T);
  }
}
