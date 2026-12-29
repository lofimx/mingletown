import { describe, expect, it } from "vitest";
import { parseBooks, Reading } from "./CastleBooks";
import { contraptions, withinReach } from "./Contraptions";
import { glideAt, propsBeside, sights, SLIDE, ZIP_LENGTH } from "./Glide";
import { bounce, hopAt, landing } from "./Hop";
import { itemSources } from "./Items";
import { Ladder } from "./Ladder";
import { MapData } from "./MapData";
import { outfitWords, parseOutfit } from "./Outfits";

const map = MapData.parse({
  era: "dream", region: "gallia", width: 4, height: 2, spawn: { x: 0, z: 0 },
  ground: [{ model: "ground/castle-boards", x: 0, z: 0 }, { model: "ground/table-top", x: 1, z: 0, level: 3 }, { model: "ground/ledge", x: 2, z: 0, level: 2 }],
  objects: [{ model: "drawbridge", x: 3, z: 0, bar: "pont-levis" }, { model: "teapot", x: 1, z: 0, level: 3 }],
});

describe("a map with heights and bars", () => {
  it("knows how high you stand on a cell, and every height there is", () => {
    expect([map.heightAt({ x: 0.2, z: 0 }), map.heightAt({ x: 1.3, z: -0.2 }), map.heightAt({ x: 2, z: 0 })]).toEqual([0, 1.5, 1]);
    expect(map.heights).toEqual([1.5, 1]);
    expect(map.objects[1].level).toBe(3);
  });

  it("knows what bars a cell", () => {
    expect(map.barAt(3, 0)).toBe("pont-levis");
    expect(map.barAt(1, 0)).toBeUndefined();
  });
});

describe("contraptions", () => {
  const things = contraptions([
    { x: 1, z: 1, kind: "glide", name: "zipline", ways: [{ to: "chateau-cuisine", label: "La cuisine" }, { to: 3 }] }, { x: 2, z: 1, kind: "hop", to: { x: 4, z: 4 } },
    { x: 3, z: 1, kind: "climb", rail: [9, 11] }, { x: 4, z: 1, kind: "take", high: true }, { x: 5, z: 1, kind: "hop", to: { x: 0, z: 0 }, high: true }, { x: 6, z: 1, kind: "play", shows: { x: 7, z: 1 } }, { kind: "sign" }, null,
  ]);

  it("are read with what they do", () => {
    expect(things.size).toBe(6);
    expect(things.get("1,1")?.ways).toEqual([{ to: "chateau-cuisine", label: "La cuisine" }]);
    expect(things.get("2,1")?.hop).toEqual({ x: 4, z: 4 });
    expect(things.get("3,1")?.rail).toEqual([9, 11]);
    expect(things.get("6,1")?.shows).toEqual({ x: 7, z: 1 });
  });

  it("are in reach from the floor, or from up high", () => {
    const from = (raised: boolean) => [...things.values()].filter((t) => withinReach(t, raised)).map((t) => t.x);
    expect(from(false)).toEqual([1, 2, 3, 6]);
    expect(from(true)).toEqual([1, 3, 4, 5, 6]); // the trampoline is for coming up
  });

  it("some things to take never run out", () => {
    expect(itemSources([{ kind: "take", x: 1, z: 2, item: "bretzel", plenty: true }, { kind: "take", x: 1, z: 3, item: "rubis-sorciere" }]).map((s) => s.plenty)).toEqual([true, false]);
  });
});

describe("the ladder", () => {
  it("slides along its rail and no further, and goes up and down", () => {
    const ladder = Ladder.on([9, 11], 6);
    expect(ladder.slid(-1)).toBe(ladder);
    const there = ladder.slid(1).slid(1).slid(1).climbed(true);
    expect([there.at, there.up, there.foot]).toEqual([{ x: 11, z: 6 }, true, { x: 11, z: 7 }]);
    expect(there.climbed(true)).toBe(there);
    expect(there.climbed(false).up).toBe(false);
  });
});

describe("hopping and landing", () => {
  it("goes over an arc from one height to the other", () => {
    const hop = { from: { x: 9, z: 7, y: 0 }, to: { x: 13, z: 8, y: 1.5 } };
    const start = hopAt(hop, 0);
    expect([start.x, start.z]).toEqual([9, 7]);
    expect(start.y).toBeCloseTo(0);
    const end = hopAt(hop, 1);
    expect([end.x, end.z]).toEqual([13, 8]);
    expect(end.y).toBeCloseTo(1.5);
    expect(Math.max(...Array.from({ length: 50 }, (_, i) => hopAt(hop, i / 49).y))).toBeCloseTo(2.5, 1);
  });

  it("bounces on the cushion, less and less, and comes to rest", () => {
    expect(bounce(0)).toBeCloseTo(2.4);
    expect(bounce(0.35)).toBeCloseTo(0);
    expect(bounce(0.545)).toBeCloseTo(0.6);
    expect(bounce(0.87)).toBeCloseTo(0.2);
    expect(bounce(1)).toBe(0);
    for (let t = 0; t <= 1; t += 0.01) expect(bounce(t)).toBeGreaterThanOrEqual(-1e-9);
  });
});

describe("gliding", () => {
  it("goes the whole way, always onward", () => {
    expect(glideAt("zip", 0).z).toBeCloseTo(0);
    expect(glideAt("zip", 1).z).toBeCloseTo(-ZIP_LENGTH);
    expect([glideAt("slide", 0).y, glideAt("slide", 1).y]).toEqual([SLIDE.drop, 0]);
    for (let t = 0; t < 1; t += 0.05) {
      expect(glideAt("zip", t + 0.05).z).toBeLessThan(glideAt("zip", t).z);
      expect(glideAt("slide", t + 0.05).y).toBeLessThan(glideAt("slide", t).y);
    }
  });

  it("passes the things of the room behind, then of the one ahead, off to the sides", () => {
    const props = propsBeside("zip", ["silly-toilet"], ["cauldron", "herb-rope"]);
    expect(props.slice(0, 6).every((p) => p.model === "silly-toilet")).toBe(true);
    expect(new Set(props.slice(6).map((p) => p.model))).toEqual(new Set(["cauldron", "herb-rope"]));
    expect(props.every((p) => Math.abs(p.x) > 1)).toBe(true);
    expect(propsBeside("slide", [], ["placard"]).length).toBe(6);
    expect(sights(["ground/castle-floor", "castle-wall", "block", "npc", "cauldron", "cauldron", "cushion-green"])).toEqual(["cauldron"]);
  });
});

describe("what's worn", () => {
  it("is only ever one of our pieces, in one of our colours", () => {
    const outfit = parseOutfit({ head: { piece: "chapeau", colour: "vert", sparkle: "etoiles" }, back: { piece: "cape", colour: "rouge", sparkle: "?" } });
    expect(outfit).toEqual({ head: { piece: "chapeau", colour: "vert", sparkle: "etoiles" }, back: { piece: "cape", colour: "rouge" } });
    expect(outfitWords(outfit)).toBe("You're wearing a witch's hat in green with stars and a cape in red.");
    expect(parseOutfit({ head: { piece: "cape", colour: "vert" }, back: { piece: "toString", colour: "vert" } })).toEqual({});
    expect(outfitWords(parseOutfit(null))).toBe("You're in your own clothes again.");
  });
});

describe("the castle's books", () => {
  const [book] = parseBooks([{ id: "chene", title: "Le Chêne", author: "x", colour: "green", at: 1, owned: false, pages: ["un", "deux", "trois"].map((text) => ({ text, english: text, scene: [{ model: "acorn", x: 0 }] })) }, { id: "vide", pages: [] }]);

  it("open where you left off, and let you go on after two tries", () => {
    let reading = Reading.of(book);
    expect([reading.page.text, reading.mayGoOn, reading.last]).toEqual(["deux", false, false]);
    reading = reading.missed();
    expect(reading.mayGoOn).toBe(false);
    expect(reading.missed().mayGoOn).toBe(true);
    expect(reading.heard().mayGoOn).toBe(true);
    expect(book.pages[0].scene).toEqual([{ model: "acorn", x: 0, y: 0, z: 0, scale: 1, turn: 0 }]);
  });

  it("turn freely through what you've read, and a book you have is all yours", () => {
    const back = Reading.of(book).turned(-1);
    expect([back.at, back.mayGoOn]).toEqual([0, true]);
    const on = Reading.of(book).turned(1);
    expect([on.at, on.mayGoOn, on.last]).toEqual([2, false, true]);
    expect(Reading.of({ ...book, owned: true, at: 0 }).turned(1).mayGoOn).toBe(true);
  });
});

describe("getting down from a high place", () => {
  // A table on cells 2 to 4 of a row of eight, its middle to stand on; something's in the way at 5.
  const heightAt = ({ x }: { x: number }) => (x >= 2 && x <= 4 ? 1.5 : 0);
  const free = ({ x, z }: { x: number; z: number }) => z === 0 && [0, 1, 3, 6, 7].includes(x);

  it("lands on the first free cell of the floor, past the edge and whatever's in the way", () => {
    expect(landing({ x: 3, z: 0 }, { x: -1, z: 0 }, free, heightAt)).toEqual({ x: 1, z: 0 });
    expect(landing({ x: 3.2, z: 0 }, { x: 5, z: 0 }, free, heightAt)).toEqual({ x: 6, z: 0 });
    expect(landing({ x: 3, z: 0 }, { x: -1, z: 1 }, free, heightAt)).toEqual({ x: 1, z: 0 }); // out of a corner
  });

  it("goes nowhere without floor that way, without a way, or from the floor", () => {
    expect(landing({ x: 3, z: 0 }, { x: 0, z: 1 }, free, heightAt)).toBeNull();
    expect(landing({ x: 3, z: 0 }, { x: 0, z: 0 }, free, heightAt)).toBeNull();
    expect(landing({ x: 0, z: 0 }, { x: 1, z: 0 }, free, heightAt)).toBeNull();
  });
});
