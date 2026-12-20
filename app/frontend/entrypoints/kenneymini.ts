import "../framework/ui/ui.css";
import "../framework/media/media.css";
import "../framework/chat/chat.css";
import "../kenneymini/kenneymini.css";
import { KenneyMiniGame } from "../kenneymini/KenneyMiniGame";
import { parseWeapons } from "../framework/grid/Weapons";
import { MenuPages } from "../framework/ui/MenuPages";
import { RosterPanel } from "../framework/ui/RosterPanel";
import { CharacterPicker } from "../framework/ui/CharacterPicker";
import { PasswordToggle } from "../framework/ui/PasswordToggle";
import { RevealWhen } from "../framework/ui/RevealWhen";

CharacterPicker.start();

const root = document.getElementById("km-game");
if (root) {
  // The player list starts collapsed on phones, where it would cover the world.
  const roster = root.querySelector<HTMLDetailsElement>(".km-roster");
  if (roster && window.matchMedia("(max-width: 640px)").matches) roster.open = false;

  // Opening the menu moves focus into it (and back to its button when it closes).
  // "Go to ›" and "Moderator ›" drill into their own pages; it always reopens on the main page.
  const menu = root.querySelector<HTMLElement>("#km-menu");
  if (menu) {
    const pages = new MenuPages(menu, ".km-menu__item");
    menu.addEventListener("toggle", (event) => {
      if ((event as ToggleEvent).newState === "open") return pages.focusFirst();
      const hadFocus = menu.contains(document.activeElement);
      pages.reset();
      if (hadFocus) root.querySelector<HTMLElement>("[data-testid=menu-button]")?.focus();
    });
  }

  const data = root.dataset;
  const game = new KenneyMiniGame(
    root,
    {
      username: data.username!,
      mapId: Number(data.mapId),
      mapSlug: data.mapSlug!,
      mapName: data.mapName!,
      mapUrl: data.mapUrl!,
      spaceUrl: data.spaceUrl!,
      spaceName: data.spaceName!,
      videoMode: data.videoMode as "explicit" | "room" | "proximity",
      combat: data.combat === "true",
      assetsUrl: data.assetsUrl!,
      player: JSON.parse(data.player!),
      weapons: parseWeapons(JSON.parse(data.weapons ?? "[]")),
      inventory: JSON.parse(data.inventory ?? "[]") as string[],
      moderator: data.moderator === "true",
    },
    new RosterPanel(root.querySelector("[data-testid=roster-count]")!, root.querySelector("#km-roster")!, "km"),
    root.querySelector("#km-overlay")!,
  );
  game.start().catch((error: unknown) => {
    console.error("[Kenneymini] failed to start", error);
    const overlay = root.querySelector<HTMLElement>("#km-overlay")!;
    overlay.textContent = "Kenney Mini couldn't start. Your browser may not support WebGL.";
    overlay.hidden = false;
  });
}

// Plain forms: show only the fields that apply, and a show/hide toggle in password fields.
RevealWhen.mount(document);
PasswordToggle.mount(document);
