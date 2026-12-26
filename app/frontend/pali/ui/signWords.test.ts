// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LanguageCode } from "../core/Languages";
import { PLAIN } from "../core/Writing";
import { drawSign, signWords } from "./signWords";
import { WordGloss } from "./WordGloss";

const FORET = { text: "forêt", lemma: "forêt", gloss: "forest", grammar: "n. f. sg." };
const road = { kind: "sign", x: 13, z: 8, lang: "fr", words: [{ text: "Nord", lemma: "nord", gloss: "north", grammar: "n. m. sg." }, { text: "\u00A0: " }, FORET, { text: "\n" }] };

describe("signWords", () => {
  it("finds the signs that bring their words, and leaves out anything else", () => {
    const signs = signWords([road, { kind: "sign", x: 1, z: 1, text: "Speak Pali!" }, { ...road, x: 2, lang: "xx" }, { ...road, x: 3, kind: "npc" }, null]);
    expect([...signs.keys()]).toEqual(["13,8"]);
    expect(signs.get("13,8")!.words.map((w) => w.text).join("")).toBe("Nord\u00A0: forêt\n");
    expect(signWords(undefined).size).toBe(0);
  });
});

describe("drawSign", () => {
  let text: HTMLElement;
  let gloss: WordGloss;
  const lookedUp = vi.fn<(code: LanguageCode, lemma: string) => void>();

  beforeEach(() => {
    lookedUp.mockClear();
    document.body.innerHTML = "<dialog open><p></p></dialog>";
    text = document.querySelector("p")!;
    gloss = new WordGloss("pl-sign-gloss", () => PLAIN, lookedUp);
    // jsdom has no popovers.
    let open = false;
    gloss.element.showPopover = () => { open = true; };
    gloss.element.hidePopover = () => { open = false; };
    vi.spyOn(gloss.element, "matches").mockImplementation(() => open); // it only asks for :popover-open
    drawSign(text, signWords([road]).get("13,8")!, gloss, PLAIN);
  });

  it("reads as written, in its language, each word a button", () => {
    expect(text.textContent).toBe("Nord\u00A0: forêt\n");
    expect(text.lang).toBe("fr");
    expect([...text.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Nord", "forêt"]);
    expect(text.nextElementSibling).toBe(gloss.element);
  });

  it("a word opens its meaning, counts once as looked up, and closes when pressed again", () => {
    const word = text.querySelectorAll("button")[1];
    word.click();
    expect(gloss.element.textContent).toContain("forest");
    expect(word.getAttribute("aria-expanded")).toBe("true");
    word.click();
    expect(gloss.element.matches(":popover-open")).toBe(false);
    expect(lookedUp.mock.calls).toEqual([["fr", "forêt"]]);
  });
});
