import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { box } from "./geometry.ts";
import { writeModel } from "./glb.ts";

const dir = mkdtempSync(join(tmpdir(), "pali-glb-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function chunks(file: string): { magic: number; version: number; json: Record<string, unknown[]>; bin: number } {
  const bytes = readFileSync(file);
  const jsonLength = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString("utf8"));
  const binAt = 20 + jsonLength;
  return { magic: bytes.readUInt32LE(0), version: bytes.readUInt32LE(4), json, bin: binAt < bytes.length ? bytes.readUInt32LE(binAt) : 0 };
}

describe("writeModel", () => {
  it("writes a GLB whose atlas is the shared file beside the assets, not an embedded copy", async () => {
    const file = join(dir, "assets/village/house.glb");
    await writeModel(file, join(dir, "assets"), "house", [box(1, 1, 1, "clay")]);
    const { magic, version, json, bin } = chunks(file);
    expect(magic).toBe(0x46546c67);
    expect(version).toBe(2);
    expect(json.images).toEqual([expect.objectContaining({ uri: "../Textures/colormap.png" })]);
    expect(json.buffers).toEqual([{ byteLength: bin }]);
    expect(bin).toBeGreaterThan(0);
    expect(json.meshes).toHaveLength(1);
  });
});
