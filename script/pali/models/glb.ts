// Writing Pali's models as GLB (the shell around the pure builders): a static
// model from parts, a rig of rigid parts with clips (animals), and Kenney
// models repainted from Pali's atlas (characters and reused props). Every
// model points at the one shared atlas, Textures/colormap.png, as Kenney's
// do at theirs, so the browser loads it once.
import { Document, Logger, NodeIO, type Material, type Node } from "@gltf-transform/core";
import { dirname, relative } from "node:path";
import { toMesh, type Part } from "./geometry.ts";
import { remapUvs, type Painter } from "./remap.ts";
import type { Clip } from "./clips.ts";

// Kenney's models carry KHR_texture_transform with nothing but texCoord 0 (an
// identity), which gltf-transform drops with a warning on every read: quiet.
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR));

/** A part of a rig: rigid parts hanging from a named node, its children placed relative to it. */
export interface RigNode {
  readonly name: string;
  readonly at?: readonly [number, number, number];
  readonly parts: readonly Part[];
  readonly children?: readonly RigNode[];
}

function atlasMaterial(doc: Document, file: string, assets: string): Material {
  const uri = relative(dirname(file), `${assets}/Textures/colormap.png`);
  const texture = doc.createTexture("colormap").setURI(uri).setMimeType("image/png").setImage(new Uint8Array(0));
  return doc.createMaterial("colormap").setBaseColorTexture(texture).setMetallicFactor(0).setRoughnessFactor(1).setDoubleSided(false);
}

function meshNode(doc: Document, name: string, parts: readonly Part[], material: Material, buffer = doc.getRoot().listBuffers()[0]): Node {
  const { positions, normals, uvs } = toMesh(parts);
  const accessor = (array: Float32Array<ArrayBuffer>, type: "VEC3" | "VEC2") => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const primitive = doc.createPrimitive()
    .setAttribute("POSITION", accessor(positions, "VEC3"))
    .setAttribute("NORMAL", accessor(normals, "VEC3"))
    .setAttribute("TEXCOORD_0", accessor(uvs, "VEC2"))
    .setMaterial(material);
  return doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive));
}

function addClips(doc: Document, clips: readonly Clip[], nodes: ReadonlyMap<string, Node>): void {
  const buffer = doc.getRoot().listBuffers()[0];
  for (const clip of clips) {
    const animation = doc.createAnimation(clip.name);
    for (const track of clip.tracks) {
      const node = nodes.get(track.node);
      if (!node) throw new Error(`clip ${clip.name}: no node ${track.node}`);
      const sampler = doc.createAnimationSampler()
        .setInput(doc.createAccessor().setType("SCALAR").setArray(new Float32Array(track.times)).setBuffer(buffer))
        .setOutput(doc.createAccessor().setType(track.path === "rotation" ? "VEC4" : "VEC3").setArray(new Float32Array(track.values)).setBuffer(buffer))
        .setInterpolation("LINEAR");
      animation.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(track.path).setSampler(sampler));
    }
  }
}

function newDocument(): Document {
  const doc = new Document();
  doc.getRoot().getAsset().generator = "Pali (script/pali/build_models.ts)";
  doc.createBuffer();
  return doc;
}

/**
 * Packs a GLB by hand: NodeIO.writeBinary embeds every image, but Pali's
 * models refer to the shared atlas by URI, as Kenney's do.
 */
async function packGlb(doc: Document): Promise<Uint8Array> {
  const { json, resources } = await io.writeJSON(doc);
  const [buffer] = json.buffers ?? [];
  const bin = buffer?.uri ? resources[buffer.uri] : new Uint8Array(0);
  if (buffer) delete buffer.uri;
  const pad = (bytes: Uint8Array, fill: number) => {
    const out = new Uint8Array(Math.ceil(bytes.length / 4) * 4).fill(fill);
    out.set(bytes);
    return out;
  };
  const jsonChunk = pad(new TextEncoder().encode(JSON.stringify(json)), 0x20);
  const binChunk = pad(bin, 0);
  const total = 12 + 8 + jsonChunk.length + (binChunk.length ? 8 + binChunk.length : 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonChunk.length, true);
  view.setUint32(16, 0x4e4f534a, true); // "JSON"
  out.set(jsonChunk, 20);
  if (binChunk.length) {
    const at = 20 + jsonChunk.length;
    view.setUint32(at, binChunk.length, true);
    view.setUint32(at + 4, 0x004e4942, true); // "BIN"
    out.set(binChunk, at + 8);
  }
  return out;
}

async function write(doc: Document, file: string): Promise<void> {
  const { writeFile, mkdir } = await import("node:fs/promises");
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, await packGlb(doc));
}

/** A static model: one mesh of the parts, and any +nodes+ by name for the client to handle apart (a roof to hide, a ground tile's scatter to turn). */
export async function writeModel(file: string, assets: string, name: string, parts: readonly Part[], nodes: Readonly<Record<string, readonly Part[]>> = {}): Promise<void> {
  const doc = newDocument();
  const material = atlasMaterial(doc, file, assets);
  const scene = doc.createScene(name).addChild(meshNode(doc, name, parts, material));
  for (const [node, its] of Object.entries(nodes)) if (its.length) scene.addChild(meshNode(doc, node, its, material));
  await write(doc, file);
}

/** A rig of rigid parts with its clips (animals). */
export async function writeRig(file: string, assets: string, rig: RigNode, clips: readonly Clip[]): Promise<void> {
  const doc = newDocument();
  const material = atlasMaterial(doc, file, assets);
  const nodes = new Map<string, Node>();
  const build = (r: RigNode): Node => {
    const node = doc.createNode(r.name).setTranslation([...(r.at ?? [0, 0, 0])] as [number, number, number]);
    nodes.set(r.name, node);
    if (r.parts.length) node.addChild(meshNode(doc, `${r.name}-mesh`, r.parts, material));
    for (const child of r.children ?? []) node.addChild(build(child));
    return node;
  };
  doc.createScene(rig.name).addChild(build(rig));
  addClips(doc, clips, nodes);
  await write(doc, file);
}

export interface Repaint {
  /** The Kenney model to start from. */
  readonly source: string;
  readonly name: string;
  readonly paint: Painter;
  /** Rigid parts to hang from named nodes (a robe's drape on the torso, a bowl in a hand). */
  readonly extras?: Readonly<Record<string, readonly Part[]>>;
  /** Clips to add (characters' gestures). */
  readonly clips?: readonly Clip[];
  /** A uniform scale for the whole model (children are smaller). */
  readonly scale?: number;
}

/** A Kenney model repainted from Pali's atlas, perhaps with parts and clips added. */
export async function writeRepainted(file: string, assets: string, r: Repaint): Promise<void> {
  const doc = await io.read(r.source);
  const root = doc.getRoot();
  const material = atlasMaterial(doc, file, assets);
  const skin = root.listSkins()[0];
  const names = skin?.listJoints().map((j) => j.getName()) ?? [];
  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    for (const p of mesh.listPrimitives()) {
      const uv = p.getAttribute("TEXCOORD_0"), position = p.getAttribute("POSITION");
      if (!uv || !position) continue;
      const joints = p.getAttribute("JOINTS_0")?.getArray(), weights = p.getAttribute("WEIGHTS_0")?.getArray();
      const skinOf = joints && weights ? { joints, weights, names } : undefined;
      uv.setArray(remapUvs(uv.getArray()!, position.getArray()!, r.paint, skinOf));
      p.setMaterial(material);
    }
  }
  for (const m of root.listMaterials()) if (m !== material) m.dispose();
  for (const t of root.listTextures()) if (t !== material.getBaseColorTexture()) t.dispose();
  for (const [nodeName, parts] of Object.entries(r.extras ?? {})) {
    const node = root.listNodes().find((n) => n.getName() === nodeName);
    if (!node) throw new Error(`${r.name}: no node ${nodeName}`);
    node.addChild(meshNode(doc, `${nodeName}-${r.name}`, parts, material));
  }
  if (r.clips?.length) addClips(doc, r.clips, new Map(root.listNodes().map((n) => [n.getName(), n])));
  const scene = root.listScenes()[0];
  scene.setName(r.name);
  for (const top of scene.listChildren()) {
    top.setName(r.name);
    if (r.scale && r.scale !== 1) top.setScale([r.scale, r.scale, r.scale]);
  }
  await write(doc, file);
}
