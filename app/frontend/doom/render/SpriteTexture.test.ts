import { describe, expect, it } from "vitest";
import { Vector2 } from "three";
import { spriteTexture } from "./SpriteTexture";

// A 2×2 picture, rows top first (as pictureImage gives them).
const image = { width: 2, height: 2, rgba: new Uint8ClampedArray(16) };

/** Where in the texture data (u across, v = row from the first row, 0..1) a point on the sprite's quad samples. */
function sampled(flip: boolean, quad: [number, number]): [number, number] {
  const texture = spriteTexture(image, flip);
  texture.updateMatrix();
  const uv = new Vector2(...quad).applyMatrix3(texture.matrix);
  return [uv.x, uv.y];
}

describe("spriteTexture", () => {
  it("puts the picture's first row at the top of the sprite (three.js puts a data texture's first row at v = 0)", () => {
    expect(sampled(false, [0, 1])).toEqual([0, 0]); // top left of the quad: the first row, first column
    expect(sampled(false, [1, 0])).toEqual([1, 1]); // bottom right: the last row, last column
  });

  it("mirrors left and right when flipped, and stays upright", () => {
    expect(sampled(true, [0, 1])).toEqual([1, 0]);
    expect(sampled(true, [1, 0])).toEqual([0, 1]);
  });
});
