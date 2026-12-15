import "../framework/media/media.css";
import "../kenneymini/kenneymini.css";
import { KenneyMiniGame } from "../kenneymini/KenneyMiniGame";
import { RosterPanel } from "../kenneymini/hud/RosterPanel";
import { CharacterPicker } from "../kenneymini/picker/CharacterPicker";

CharacterPicker.start();

const root = document.getElementById("km-game");
if (root) {
  // The player list starts collapsed on phones, where it would cover the world.
  const roster = root.querySelector<HTMLDetailsElement>(".km-roster");
  if (roster && window.matchMedia("(max-width: 640px)").matches) roster.open = false;

  // Opening the menu moves focus into it (and back to its button when it closes).
  const menu = root.querySelector<HTMLElement>("#km-menu");
  menu?.addEventListener("toggle", (event) => {
    if ((event as ToggleEvent).newState === "open") menu.querySelector<HTMLElement>(".km-menu__item")?.focus();
    else if (menu.contains(document.activeElement)) root.querySelector<HTMLElement>("[data-testid=menu-button]")?.focus();
  });

  const data = root.dataset;
  const game = new KenneyMiniGame(
    root,
    {
      username: data.username!,
      mapId: Number(data.mapId),
      mapSlug: data.mapSlug!,
      mapName: data.mapName!,
      mapUrl: data.mapUrl!,
      videoMode: data.videoMode as "explicit" | "room" | "proximity",
      assetsUrl: data.assetsUrl!,
      player: JSON.parse(data.player!),
    },
    new RosterPanel(root.querySelector("[data-testid=roster-count]")!, root.querySelector("#km-roster")!),
    root.querySelector("#km-overlay")!,
  );
  game.start().catch((error: unknown) => {
    console.error("[Kenneymini] failed to start", error);
    const overlay = root.querySelector<HTMLElement>("#km-overlay")!;
    overlay.textContent = "Kenney Mini couldn't start. Your browser may not support WebGL.";
    overlay.hidden = false;
  });
}
