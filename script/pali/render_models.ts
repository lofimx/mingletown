// Renders Pali's models to PNG in headless Chromium (Playwright), from the
// same isometric angle as the game: character previews for the picker, and
// contact sheets for looking the models over.
//
//   node script/pali/render_models.ts previews
//       → public/pali/assets/characters/previews/<id>.png (every characters/*.glb)
//   node script/pali/render_models.ts items
//       → public/pali/assets/items/<key>.png (each item in catalogue.json, from its model)
//   node script/pali/render_models.ts pictures
//       → public/pali/assets/pictures/<key>.png (each picture made for an everyday word)
//   node script/pali/render_models.ts merveilles
//       → public/pali/assets/merveilles/<key>.png (each merveille, from the front)
//   node script/pali/render_models.ts ride
//       → public/pali/assets/ride/<key>.png (the ride's, for its buttons)
//   node script/pali/render_models.ts sheet <out.png> [key[@clip[@seconds]] ...]
//       → one image of the models (keys like "village/house"; default: all of them;
//         SHEET_SIZE and SHEET_COLUMNS set the tile size and columns)
//
// It serves the repository read-only on 127.0.0.1 for the page, which loads
// three.js from node_modules through an import map.
import { createServer } from "node:http";
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { extname, join, normalize, relative, resolve } from "node:path";
import { chromium } from "playwright";

const ROOT = resolve(import.meta.dirname, "../..");
const ASSETS = join(ROOT, "public/pali/assets");
const TYPES: Record<string, string> = { ".js": "text/javascript", ".glb": "model/gltf-binary", ".png": "image/png", ".html": "text/html" };

const PAGE = `<!DOCTYPE html><html><body style="margin:0;background:transparent">
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const loader = new GLTFLoader();
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x000000, 0);
const VIEW = new THREE.Vector3(1, 0.85, 1).normalize();
window.renderModel = async (url, size, clip, portrait, time = 0.25) => {
  const gltf = await loader.loadAsync(url);
  const object = gltf.scene;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#8a7a5e", 1.6), new THREE.AmbientLight("#ffffff", 0.45));
  const sun = new THREE.DirectionalLight("#fff3dc", 2.1);
  sun.position.set(4, 8, 3);
  scene.add(sun, object);
  const named = clip && gltf.animations.find((a) => a.name === clip);
  if (named) { const mixer = new THREE.AnimationMixer(object); mixer.clipAction(named).play(); mixer.update(time); }
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const center = box.getCenter(new THREE.Vector3());
  const front = portrait === "front"; // all of it, from the front; a portrait is of its head
  const view = portrait ? new THREE.Vector3(0.35, 0.25, 1).normalize() : VIEW;
  const radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 0.2) * (front ? 0.82 : portrait ? 0.72 : 1);
  if (portrait && !front) center.y = box.min.y + (box.max.y - box.min.y) * 0.64;
  const camera = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 0.01, 100);
  camera.position.copy(center).addScaledVector(view, 20);
  camera.lookAt(center);
  renderer.setSize(size, size, false);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL("image/png");
};
window.sheet = async (items, size, columns) => {
  const rows = Math.ceil(items.length / columns);
  const canvas = document.createElement("canvas");
  canvas.width = columns * size; canvas.height = rows * (size + 18);
  const g = canvas.getContext("2d");
  g.fillStyle = "#3a3f44"; g.fillRect(0, 0, canvas.width, canvas.height);
  for (const [i, item] of items.entries()) {
    const img = new Image(); img.src = await window.renderModel(item.url, size, item.clip, item.front ? "front" : false, item.time); await img.decode();
    const x = (i % columns) * size, y = Math.floor(i / columns) * (size + 18);
    g.drawImage(img, x, y);
    g.fillStyle = "#fff"; g.font = "12px sans-serif"; g.fillText(item.label, x + 4, y + size + 13);
  }
  return canvas.toDataURL("image/png");
};
window.ready = true;
</script></body></html>`;

function serve(): Promise<{ url: string; close: () => void }> {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
    if (path === "/__render.html") return res.writeHead(200, { "content-type": "text/html" }).end(PAGE);
    const file = normalize(join(ROOT, path));
    if (relative(ROOT, file).startsWith("..")) return res.writeHead(403).end();
    try {
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(await readFile(file));
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;
    done({ url: `http://127.0.0.1:${port}`, close: () => server.close() });
  }));
}

async function glbs(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true, recursive: true })) {
    if (entry.isFile() && entry.name.endsWith(".glb")) out.push(relative(ASSETS, join(entry.parentPath, entry.name)).replace(/\.glb$/, ""));
  }
  return out.sort();
}

const decode = (dataUrl: string) => Buffer.from(dataUrl.split(",")[1], "base64");

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  const { url, close } = await serve();
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage();
    page.on("pageerror", (e) => console.error(e));
    await page.goto(`${url}/__render.html`);
    await page.waitForFunction(() => (window as unknown as { ready: boolean }).ready);
    const asset = (key: string) => `${url}/public/pali/assets/${key}.glb`;
    if (command === "previews") {
      const out = join(ASSETS, "characters/previews");
      await mkdir(out, { recursive: true });
      for (const key of (await glbs(join(ASSETS, "characters"))).filter((k) => !k.includes("/previews/"))) {
        const png = await page.evaluate(([u]) => (window as unknown as { renderModel: (...a: unknown[]) => Promise<string> }).renderModel(u, 128, "idle", true), [asset(key)]);
        await writeFile(join(out, `${key.split("/").pop()}.png`), decode(png));
      }
      console.log(`previews written to ${relative(ROOT, out)}`);
    } else if (command === "items") {
      const out = join(ASSETS, "items");
      await mkdir(out, { recursive: true });
      const catalogue = JSON.parse(await readFile(join(ROOT, "app/frontend/pali/core/catalogue.json"), "utf8")) as { items: Record<string, { model: string }> };
      for (const [key, item] of Object.entries(catalogue.items)) {
        const clip = item.model.startsWith("animals/") ? "idle" : null;
        const png = await page.evaluate(([u, c]) => (window as unknown as { renderModel: (...a: unknown[]) => Promise<string> }).renderModel(u, 96, c, false), [asset(item.model), clip]);
        await writeFile(join(out, `${key}.png`), decode(png));
      }
      console.log(`items written to ${relative(ROOT, out)}`);
    } else if (command === "pictures" || command === "ride") {
      const keys = await glbs(join(ASSETS, command));
      for (const key of keys) {
        const png = await page.evaluate(([u]) => (window as unknown as { renderModel: (...a: unknown[]) => Promise<string> }).renderModel(u, 128, null, false), [asset(key)]);
        await writeFile(join(ASSETS, `${key}.png`), decode(png));
      }
      console.log(`${keys.length} pictures written`);
    } else if (command === "merveilles") {
      const keys = await glbs(join(ASSETS, "merveilles"));
      for (const key of keys) {
        const png = await page.evaluate(([u]) => (window as unknown as { renderModel: (...a: unknown[]) => Promise<string> }).renderModel(u, 128, "idle", "front"), [asset(key)]);
        await writeFile(join(ASSETS, `${key}.png`), decode(png));
      }
      console.log(`${keys.length} merveilles written`);
    } else if (command === "sheet") {
      const [out, ...keys] = args;
      const list = keys.length ? keys : await glbs(ASSETS);
      // A key may name a clip and a time: "characters/npc/potter@bow@0.6".
      const items = list.map((entry) => {
        const [key, clip, time] = entry.split("@");
        const animated = ["characters/", "animals/", "monsters/", "merveilles/"].some((dir) => key.startsWith(dir));
        return { url: asset(key), label: entry, front: key.startsWith("merveilles/"), clip: clip ?? (animated ? "idle" : null), time: time ? Number(time) : 0.25 };
      });
            const size = Number(process.env.SHEET_SIZE ?? 160), columns = Number(process.env.SHEET_COLUMNS ?? 8);
      const png = await page.evaluate(([i, s, c]) => (window as unknown as { sheet: (...a: unknown[]) => Promise<string> }).sheet(i, s, c), [items, size, columns] as const);
      await writeFile(out, decode(png));
      console.log(`${items.length} models → ${out}`);
    } else {
      throw new Error("usage: render_models.ts previews | items | pictures | merveilles | ride | sheet <out.png> [key ...]");
    }
  } finally {
    await browser.close();
    close();
  }
}

await main();
