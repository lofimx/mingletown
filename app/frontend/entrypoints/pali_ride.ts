import "@fontsource/noto-sans/400.css";
import "@fontsource/noto-sans/700.css";
import "../framework/ui/ui.css";
import "../framework/media/media.css";
import "../pali/pali.css";
import "../pali/ride/ride.css";
import { tooltip } from "../framework/ui/Tooltip";
import { RideGame, type RideConfig } from "../pali/ride/RideGame";
import { parseWorldSpeech } from "../pali/speech/core/Speaking";

const root = document.getElementById("pl-ride");
if (root) {
  for (const b of root.querySelectorAll<HTMLElement>("[data-tooltip]")) tooltip(b, b.dataset.tooltip!);
  const config = JSON.parse(root.dataset.config!) as Omit<RideConfig, "speech"> & { speech: unknown };
  new RideGame(root, { ...config, speech: parseWorldSpeech(config.speech) }).start();
}
