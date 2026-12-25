/**
 * Packs espeak-ng's French data for the browser (run by import_speech.sh):
 *
 *   node script/pali/pack_espeak.mjs <unpacked npm package> <destination>
 *
 * The package's espeak-ng.data holds every language's files end to end
 * (24 MB); its script names each one's place. Written out: fr.data (French's
 * files only), fr.json (where each goes: speech/Espeak.ts puts them back),
 * and the package's script and licence as they are.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const FRENCH = /^\/?(.*\/)?espeak-ng-data\/(fr_dict|intonations|phondata|phonindex|phontab|lang\/roa\/fr)$/;
const [from, to] = process.argv.slice(2);
if (!from || !to) throw new Error("usage: pack_espeak.mjs <package> <destination>");

const script = readFileSync(join(from, "espeak-ng.js"), "utf8");
const data = readFileSync(join(from, "espeak-ng.data"));
const files = [...script.matchAll(/filename:"([^"]+)",start:(\d+),end:(\d+)/g)].map(([, name, start, end]) => ({ name, start: Number(start), end: Number(end) }));
const kept = files.filter((f) => FRENCH.test(f.name));
if (kept.length !== 6) throw new Error(`expected French's 6 files, found ${kept.length}`);

mkdirSync(to, { recursive: true });
writeFileSync(join(to, "fr.data"), Buffer.concat(kept.map((f) => data.subarray(f.start, f.end))));
writeFileSync(join(to, "fr.json"), JSON.stringify({ size: data.length, pieces: kept.map((f) => ({ start: f.start, length: f.end - f.start })) }));
for (const file of ["espeak-ng.js", "COPYING"]) copyFileSync(join(from, file), join(to, file));
