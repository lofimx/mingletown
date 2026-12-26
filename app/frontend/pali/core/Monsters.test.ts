import { describe, expect, it } from "vitest";
import { Walkability } from "../../framework/grid/Walkability";
import { distance, foughtWords, LEASH, Monster, parseFought, parseMonsters, type MonsterSpec } from "./Monsters";

const cells = Array.from({ length: 20 * 5 }, (_, i) => ({ x: i % 20, z: Math.floor(i / 20) }));
const walk = Walkability.fromMap({ width: 20, height: 5, ground: cells, objects: [] });
const SPEC: MonsterSpec = { x: 5, z: 2, id: "gelee", name: "jelly", words: {}, model: "m", hearts: 2, speed: 1, sight: 3, exit: "It goes splat.", size: 0, boss: false, breath: null };

/** Runs +seconds+ with you at +you+; counts the blows that land. */
function run(monster: Monster, you: { x: number; z: number }, seconds: number) {
  let blows = 0;
  for (let t = 0; t < seconds; t += 0.05) {
    const next = monster.step(you, 0.05, walk);
    monster = next.monster;
    if (next.struck) blows++;
  }
  return { monster, blows };
}

describe("a monster", () => {
  it("waits at home while you're far", () => {
    const { monster, blows } = run(Monster.at(SPEC), { x: 12, z: 2 }, 3);
    expect([monster.mode, monster.position, blows]).toEqual(["home", { x: 5, z: 2 }, 0]);
  });

  it("comes for you, then strikes, with a rest between blows", () => {
    const you = { x: 7.5, z: 2 };
    expect(run(Monster.at(SPEC), you, 1).blows).toBe(0);
    const { monster, blows } = run(Monster.at(SPEC), you, 6);
    expect(distance(monster.position, you)).toBeLessThan(1);
    expect(blows).toBeGreaterThanOrEqual(1);
    expect(blows).toBeLessThanOrEqual(3);
  });

  it("misses if you step back while its arm is raised", () => {
    let monster = Monster.at(SPEC);
    while (monster.mode !== "windup") monster = monster.step({ x: 6, z: 2 }, 0.05, walk).monster;
    expect(run(monster, { x: 7.4, z: 2 }, 1).blows).toBe(0);
  });

  it("stands dazed when hit, its blow spoiled", () => {
    let monster = Monster.at(SPEC);
    while (monster.mode !== "windup") monster = monster.step({ x: 5.5, z: 2 }, 0.05, walk).monster;
    expect(run(monster.dazed(), { x: 5.5, z: 2 }, 0.9).blows).toBe(0);
  });

  it("reaches further the bigger it is", () => {
    const you = { x: 7.2, z: 2 };
    expect(run(Monster.at({ ...SPEC, size: 1.5, speed: 0.01 }), you, 1.5).blows).toBe(1);
    expect(run(Monster.at({ ...SPEC, speed: 0.01 }), you, 1.5).blows).toBe(0);
  });

  it("gives up when you leave its place, and goes home", () => {
    const { monster } = run(Monster.at(SPEC), { x: 7.5, z: 2 }, 2);
    const back = run(monster, { x: 5 + LEASH + 1, z: 2 }, 5).monster;
    expect(back.mode).toBe("home");
    expect(distance(back.position, SPEC)).toBeLessThan(0.1);
  });
});

describe("what a fight says", () => {
  const fought = (o: object) => parseFought({ x: 5, z: 2, hearts: 1, ...o })!;
  it("a hit, a miss, a blow that goes through, and the end", () => {
    expect(foughtWords(fought({ hit: true }), SPEC)).toBe("You hit the jelly. 1 of 2 hearts left.");
    expect(foughtWords(fought({}), SPEC)).toBe("You missed the jelly.");
    expect(foughtWords(fought({ magic_only: true }), SPEC)).toContain("Try magic");
    expect(foughtWords(fought({ hit: true, beaten: true, hearts: 0, coins: 1 }), SPEC)).toBe("It goes splat. You find a gold coin.");
  });
  it("a guard's end opens its gate; a boss is worn down, then won over", () => {
    expect(foughtWords(fought({ hit: true, beaten: true, hearts: 0, coins: 1, opened: [{ x: 1, z: 1 }] }), SPEC)).toContain("the way is open");
    expect(foughtWords(fought({ hit: true, last_heart: true }), SPEC)).toContain("Say the words that make peace");
    expect(foughtWords(fought({ hit: true, beaten: true, befriended: true }), SPEC)).toBe("It goes splat.");
  });
  it("reads only what's well formed", () => {
    expect(parseFought({})).toBeNull();
    expect(parseMonsters([{ x: 1 }, { ...SPEC }])).toHaveLength(1);
  });
});
