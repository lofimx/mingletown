import { ClampToEdgeWrapping, type DataTexture } from "three";
import type { Image } from "../core/Graphics";
import { textureOf } from "./LevelMesh";

/**
 * A sprite's picture as a texture for a three.js Sprite, the right way up.
 * Pictures come top row first, but three.js puts a data texture's first row
 * at v = 0, the bottom of a sprite's quad (walls and flats set their own
 * coordinates, so they don't need this). Flipped sprites (Doom's mirrored
 * rotations) are also mirrored left to right.
 */
export function spriteTexture(image: Image, flip: boolean): DataTexture {
  const texture = textureOf(image);
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping; // turned round, u and v still run 0..1: no bleeding from the far edge
  texture.repeat.set(flip ? -1 : 1, -1);
  texture.offset.set(flip ? 1 : 0, 1);
  return texture;
}
