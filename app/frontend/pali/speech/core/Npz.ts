/**
 * Reads NumPy .npz files (zip archives of .npy arrays), as Kitten ships its
 * voice packs: stored (uncompressed) entries of little-endian float32 arrays.
 * Deflated entries, other dtypes and Fortran order are refused, not guessed.
 */
export interface NpyArray {
  shape: number[];
  data: Float32Array;
}

const LOCAL_HEADER = 0x04034b50;

function readNpy(bytes: Uint8Array, name: string): NpyArray {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] !== 0x93 || String.fromCharCode(...bytes.subarray(1, 6)) !== "NUMPY") throw new Error(`${name}: not a .npy array`);
  const major = bytes[6];
  const headerLength = major === 1 ? view.getUint16(8, true) : view.getUint32(8, true);
  const start = major === 1 ? 10 : 12;
  const header = new TextDecoder().decode(bytes.subarray(start, start + headerLength));
  const descr = /'descr':\s*'([^']+)'/.exec(header)?.[1];
  const fortran = /'fortran_order':\s*(True|False)/.exec(header)?.[1];
  const shape = /'shape':\s*\(([^)]*)\)/.exec(header)?.[1];
  if (descr !== "<f4") throw new Error(`${name}: dtype ${descr}, wanted <f4`);
  if (fortran !== "False") throw new Error(`${name}: Fortran order is not supported`);
  const dims = (shape ?? "").split(",").map((s) => s.trim()).filter(Boolean).map(Number);
  const count = dims.reduce((a, b) => a * b, 1);
  const offset = start + headerLength;
  if (bytes.byteLength - offset < count * 4) throw new Error(`${name}: truncated`);
  const copy = bytes.slice(offset, offset + count * 4); // aligned for Float32Array
  return { shape: dims, data: new Float32Array(copy.buffer) };
}

/** The uncompressed size from a zip64 extra field (numpy always writes one). */
function zip64Size(view: DataView, start: number, length: number, name: string): number {
  for (let at = start; at + 4 <= start + length; ) {
    const id = view.getUint16(at, true);
    const size = view.getUint16(at + 2, true);
    if (id === 0x0001) return Number(view.getBigUint64(at + 4, true));
    at += 4 + size;
  }
  throw new Error(`${name}: zip64 size missing`);
}

/** Every array in the archive, keyed by name without ".npy". */
export function readNpz(buffer: ArrayBuffer): Map<string, NpyArray> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const arrays = new Map<string, NpyArray>();
  let at = 0;
  while (at + 30 <= bytes.byteLength && view.getUint32(at, true) === LOCAL_HEADER) {
    const flags = view.getUint16(at + 6, true);
    const method = view.getUint16(at + 8, true);
    const nameLength = view.getUint16(at + 26, true);
    const extraLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 30, at + 30 + nameLength));
    const extraStart = at + 30 + nameLength;
    const dataStart = extraStart + extraLength;
    if (method !== 0) throw new Error(`${name}: compressed entries are not supported`);
    if (flags & 0x08) throw new Error(`${name}: entries with data descriptors are not supported`);
    let size = view.getUint32(at + 22, true); // uncompressed size
    if (size === 0xffffffff) size = zip64Size(view, extraStart, extraLength, name);
    arrays.set(name.replace(/\.npy$/, ""), readNpy(bytes.subarray(dataStart, dataStart + size), name));
    at = dataStart + size;
  }
  return arrays;
}
