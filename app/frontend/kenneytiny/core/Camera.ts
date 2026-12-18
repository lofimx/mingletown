import type { Vec2 } from "../../framework/grid/types";
import { TILE_PX } from "./TileMap";

export const MIN_ZOOM = 2;
export const MAX_ZOOM = 6;

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** The starting zoom (in CSS pixels per tile pixel) for a viewport this many CSS pixels wide. */
export function defaultZoom(cssWidth: number): number {
  return cssWidth <= 640 ? 2 : 3;
}

/**
 * Where the map sits on screen: centred on the focus (you), but never showing
 * past the map's edges, and centred whole when it fits. Works in device pixels
 * with a whole-number scale and origin, so every tile pixel is a crisp square.
 */
export class Camera {
  readonly tilePx: number;

  private constructor(readonly scale: number, readonly originX: number, readonly originY: number) {
    this.tilePx = TILE_PX * scale;
  }

  /** viewport in device pixels; scale is device pixels per tile pixel (a whole number). */
  static of(viewport: Size, map: Size, scale: number, focus: Vec2): Camera {
    const tilePx = TILE_PX * scale;
    const axis = (view: number, cells: number, at: number): number => {
      const size = cells * tilePx;
      if (size <= view) return Math.round((view - size) / 2);
      return Math.min(0, Math.max(view - size, Math.round(view / 2 - (at + 0.5) * tilePx)));
    };
    return new Camera(scale, axis(viewport.width, map.width, focus.x), axis(viewport.height, map.height, focus.z));
  }

  static clampZoom(zoom: number): number {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(zoom)));
  }

  /** The screen point (device pixels) at the centre of a grid position. */
  toScreen(p: Vec2): { x: number; y: number } {
    return { x: this.originX + (p.x + 0.5) * this.tilePx, y: this.originY + (p.z + 0.5) * this.tilePx };
  }

  /** The grid position under a screen point (device pixels). */
  toGrid(x: number, y: number): Vec2 {
    return { x: (x - this.originX) / this.tilePx - 0.5, z: (y - this.originY) / this.tilePx - 0.5 };
  }
}
