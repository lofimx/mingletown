import { describe, expect, it } from "vitest";
import { readNpz } from "./Npz";

/** A .npy v1 file of float32s. */
function npy(shape: number[], values: number[]): Uint8Array {
  let header = `{'descr': '<f4', 'fortran_order': False, 'shape': (${shape.join(", ")}${shape.length === 1 ? "," : ""}), }`;
  while ((10 + header.length + 1) % 64) header += " ";
  header += "\n";
  const out = new Uint8Array(10 + header.length + values.length * 4);
  out.set([0x93, ...[..."NUMPY"].map((c) => c.charCodeAt(0)), 1, 0]);
  new DataView(out.buffer).setUint16(8, header.length, true);
  out.set([...header].map((c) => c.charCodeAt(0)), 10);
  new Float32Array(out.buffer, 10 + header.length).set(values);
  return out;
}

/** A stored zip entry, as numpy writes it (zip64: sizes in the extra field). */
function entry(name: string, data: Uint8Array, zip64 = true): Uint8Array {
  const nameBytes = new TextEncoder().encode(name);
  const extra = zip64 ? 20 : 0;
  const out = new Uint8Array(30 + nameBytes.length + extra + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x04034b50, true);
  view.setUint32(18, zip64 ? 0xffffffff : data.length, true);
  view.setUint32(22, zip64 ? 0xffffffff : data.length, true);
  view.setUint16(26, nameBytes.length, true);
  view.setUint16(28, extra, true);
  out.set(nameBytes, 30);
  if (zip64) {
    view.setUint16(30 + nameBytes.length, 0x0001, true);
    view.setUint16(32 + nameBytes.length, 16, true);
    view.setBigUint64(34 + nameBytes.length, BigInt(data.length), true);
    view.setBigUint64(42 + nameBytes.length, BigInt(data.length), true);
  }
  out.set(data, 30 + nameBytes.length + extra);
  return out;
}

const archive = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0) + 4);
  let at = 0;
  for (const p of parts) (out.set(p, at), (at += p.length));
  new DataView(out.buffer).setUint32(at, 0x02014b50, true); // the central directory starts
  return out.buffer;
};

describe("readNpz", () => {
  it("reads each voice's array by name, with its shape", () => {
    const arrays = readNpz(archive(entry("priya.npy", npy([2, 3], [1, 2, 3, 4, 5, 6])), entry("arjun.npy", npy([3], [7, 8, 9]), false)));
    expect([...arrays.keys()]).toEqual(["priya", "arjun"]);
    expect(arrays.get("priya")?.shape).toEqual([2, 3]);
    expect([...arrays.get("priya")!.data]).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...arrays.get("arjun")!.data]).toEqual([7, 8, 9]);
  });

  it("refuses what it can't read rather than guessing", () => {
    const compressed = entry("x.npy", npy([1], [1]), false);
    new DataView(compressed.buffer).setUint16(8, 8, true);
    expect(() => readNpz(archive(compressed))).toThrow(/compressed/);
    const doubles = npy([1], [1]);
    doubles.set([..."<f8"].map((c) => c.charCodeAt(0)), 21); // after "{'descr': '"
    expect(() => readNpz(archive(entry("x.npy", doubles)))).toThrow(/<f8/);
  });
});
