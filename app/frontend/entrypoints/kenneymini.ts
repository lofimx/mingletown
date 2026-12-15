import "../framework/media/media.css";
import "../kenneymini/kenneymini.css";
import { KenneyMiniGame } from "../kenneymini/KenneyMiniGame";
import { RosterPanel } from "../kenneymini/hud/RosterPanel";

const root = document.getElementById("km-game");
if (root) {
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
