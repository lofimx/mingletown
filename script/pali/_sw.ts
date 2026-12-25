import { NodeIO } from "@gltf-transform/core";
import { PNG } from "pngjs";
import { readFileSync } from "node:fs";
const dir = "script/pali/kenney/characters/";
const png = PNG.sync.read(readFileSync(dir + "Textures/colormap.png"));
const px = (u: number, v: number) => { const x = Math.min(511, Math.floor(u * 512)), y = Math.min(511, Math.floor(v * 512)); const i = (y * 512 + x) * 4; return "#" + [0, 1, 2].map((k) => png.data[i + k].toString(16).padStart(2, "0")).join(""); };
for (const name of process.argv.slice(2)) {
  const doc = await new NodeIO().read(dir + `character-${name}.glb`);
  const joints = doc.getRoot().listSkins()[0].listJoints().map((j) => j.getName());
  const t = new Map<string, { n: number; bones: Set<string>; col: string; ys: number[] }>();
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const uv = p.getAttribute("TEXCOORD_0")!.getArray()!, J = p.getAttribute("JOINTS_0")!.getArray()!, W = p.getAttribute("WEIGHTS_0")!.getArray()!, P = p.getAttribute("POSITION")!.getArray()!;
    for (let i = 0; i < uv.length / 2; i++) {
      let b = 0; for (let k = 1; k < 4; k++) if (W[i * 4 + k] > W[i * 4 + b]) b = k;
      const key = `c${Math.floor(uv[i * 2] * 16)}r${Math.floor(uv[i * 2 + 1] * 4)}`;
      const e = t.get(key) ?? { n: 0, bones: new Set(), col: px(uv[i * 2], uv[i * 2 + 1]), ys: [] };
      e.n++; e.bones.add(joints[J[i * 4 + b]]); e.ys.push(P[i * 3 + 1]); t.set(key, e);
    }
  }
  console.log("##", name, [...t].sort().map(([k, e]) => `${k} ${e.col} ${[...e.bones].map(b=>b.replace("arm-","a").replace("leg-","l").replace("left","L").replace("right","R")).join(",")} ${Math.min(...e.ys).toFixed(2)}-${Math.max(...e.ys).toFixed(2)}`).join(" | "));
}
