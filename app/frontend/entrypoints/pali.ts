import "@fontsource/noto-sans/400.css";
import "@fontsource/noto-sans/700.css";
import "../framework/ui/ui.css";
import "../framework/media/media.css";
import "../framework/chat/chat.css";
import "../pali/pali.css";
import "../pali/ui/script-switch.css";
import { CharacterPicker } from "../framework/ui/CharacterPicker";
import { MenuPages } from "../framework/ui/MenuPages";
import { RosterPanel } from "../framework/ui/RosterPanel";
import { PaliGame } from "../pali/PaliGame";
import { parseWorldSpeech } from "../pali/speech/core/Speaking";
import { isLanguage } from "../pali/core/Languages";
import { parseOwned } from "../pali/core/Merveilles";
import { PLAIN, type Writing } from "../pali/core/Writing";
import { ScriptSwitch } from "../pali/ui/ScriptSwitch";

CharacterPicker.start();

const root = document.getElementById("pl-game");
// How words are written on this map, besides the script switches: which French this is, and how much Japanese the player reads.
const writing: Writing = {
  ...PLAIN,
  french: root?.dataset.french ?? PLAIN.french,
  reader: { level: Number(root?.dataset.japaneseLevel) || 1, known: new Set() },
};
ScriptSwitch.mount(document, writing);

if (root) {
  // The player list starts collapsed on phones, where it would cover the world.
  const roster = root.querySelector<HTMLDetailsElement>(".pl-roster");
  if (roster && window.matchMedia("(max-width: 640px)").matches) roster.open = false;

  // Opening the menu moves focus into it (and back to its button when it closes).
  // "Go to ›" drills into its own page; it always reopens on the main page.
  const menu = root.querySelector<HTMLElement>("#pl-menu");
  if (menu) {
    const pages = new MenuPages(menu, ".pl-menu__item");
    menu.addEventListener("toggle", (event) => {
      if ((event as ToggleEvent).newState === "open") return pages.focusFirst();
      const hadFocus = menu.contains(document.activeElement);
      pages.reset();
      if (hadFocus) root.querySelector<HTMLElement>("[data-testid=menu-button]")?.focus();
    });
  }

  const data = root.dataset;
  const game = new PaliGame(
    root,
    {
      username: data.username!,
      mapId: Number(data.mapId),
      mapSlug: data.mapSlug!,
      mapName: data.mapName!,
      mapUrl: data.mapUrl!,
      assetsUrl: data.assetsUrl!,
      spaceUrl: data.spaceUrl!,
      spaceName: data.spaceName!,
      videoMode: data.videoMode as "explicit" | "room" | "proximity",
      period: data.period!,
      languages: (data.languages ?? "").split(" ").filter(isLanguage),
      writing,
      player: JSON.parse(data.player!),
      bag: JSON.parse(data.bag ?? "[]"),
      people: JSON.parse(data.people ?? "[]"),
      journal: JSON.parse(data.journal ?? "{}"),
      meditated: data.meditated === "true",
      slept: data.slept === "asleep" || data.slept === "awake" || data.slept === "fainted" || data.slept === "freed" ? data.slept : null,
      landed: data.landed === "zip" || data.landed === "slide" || data.landed === "pole" ? data.landed : null,
      host: data.host || null,
      coins: Number(data.coins) || 0,
      wielding: data.wielding || null,
      merveilles: parseOwned(JSON.parse(data.merveilles ?? "[]")),
      companion: data.companion || null,
      recitalsUrl: data.recitalsUrl!,
      drawingsUrl: data.drawingsUrl!,
      speech: parseWorldSpeech(JSON.parse(data.speech ?? "{}")),
      hearing: data.hearingsUrl ? { url: data.hearingsUrl, keepUrl: data.recordingsUrl ?? null, maxSeconds: Number(data.hearingSeconds) || 15 } : null,
    },
    new RosterPanel(root.querySelector("[data-testid=roster-count]")!, root.querySelector("#pl-roster")!, "pl"),
    root.querySelector("#pl-overlay")!,
  );
  game.start().catch((error: unknown) => {
    console.error("[Pali] failed to start", error);
    const overlay = root.querySelector<HTMLElement>("#pl-overlay")!;
    overlay.textContent = "Pali couldn't start. Your browser may not support WebGL.";
    overlay.hidden = false;
  });
}
