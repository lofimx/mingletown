import { DevicePanel, el } from "./DevicePanel";
import { icon, type IconName } from "../ui/icons";
import { tooltip } from "../ui/Tooltip";
import type { DevicePreferences, JoinChoice } from "./DevicePreferences";
import type { LocalMedia } from "./LocalMedia";
import type { SpeakerOutput } from "./SpeakerOutput";

/**
 * Meet-style check before joining: preview, level meter, device pickers, mic
 * and camera toggles, then "Join now" or "Join without camera and mic".
 * Asked once per browser session; later page loads (e.g. through a portal)
 * reuse the choice silently.
 */
export class PreJoin {
  static async run(
    host: HTMLElement,
    title: string,
    media: LocalMedia,
    speaker: SpeakerOutput,
    prefs: DevicePreferences,
  ): Promise<JoinChoice> {
    const remembered = prefs.loadJoinChoice();
    if (remembered) {
      await media.start(remembered.mic, remembered.camera);
      return remembered;
    }

    // A native modal <dialog>: it traps focus and makes the page behind it inert.
    // Escape doesn't dismiss it: you must choose how to join.
    const dialog = document.createElement("dialog");
    dialog.className = "mt-prejoin";
    dialog.setAttribute("aria-labelledby", "mt-prejoin-title");
    dialog.addEventListener("cancel", (e) => e.preventDefault());
    const heading = el("h2", undefined, title);
    heading.id = "mt-prejoin-title";
    const panel = new DevicePanel(media, speaker);
    const toggles = el("div", "mt-prejoin__toggles");
    const micButton = iconToggle("Microphone", "mic", "mic-off", () => void media.setMic(!media.micOn));
    const cameraButton = iconToggle("Camera", "camera", "camera-off", () => void media.setCamera(!media.cameraOn));
    toggles.append(micButton, cameraButton);
    const join = el("button", "mt-button-primary", "Join now") as HTMLButtonElement;
    const without = el("button", "mt-button-secondary", "Join without camera and mic") as HTMLButtonElement;
    const actions = el("div", "mt-prejoin__actions");
    actions.append(join, without);
    dialog.append(heading, panel.element, toggles, actions);
    host.append(dialog);
    dialog.showModal();

    const sync = () => {
      setPressed(micButton, media.micOn);
      setPressed(cameraButton, media.cameraOn);
    };
    const unsubscribe = media.onChange(sync);
    sync();
    void media.start(true, true);
    // Start at the heading, so screen readers hear what this is and the top
    // isn't scrolled away on small screens; Tab reaches the controls.
    heading.tabIndex = -1;
    heading.focus();

    const choice = await new Promise<JoinChoice>((resolve) => {
      join.addEventListener("click", () => resolve({ mic: media.micOn, camera: media.cameraOn }));
      without.addEventListener("click", async () => {
        await media.setMic(false);
        await media.setCamera(false);
        resolve({ mic: false, camera: false });
      });
    });
    unsubscribe();
    panel.dispose();
    dialog.close();
    dialog.remove();
    prefs.saveJoinChoice(choice);
    return choice;
  }
}

/**
 * A round icon toggle (mic or camera). Both icons are in the button; CSS shows
 * the one matching `aria-pressed`, so toggling never rebuilds it.
 */
export function iconToggle(label: string, onIcon: IconName, offIcon: IconName, onClick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "mt-toggle mt-toggle--icon";
  button.dataset.label = label;
  button.append(icon(onIcon, "mt-icon--on"), icon(offIcon, "mt-icon--off"));
  button.addEventListener("click", onClick);
  return button;
}

/** A round icon button with a fixed name (settings, leave). */
export function iconButton(label: string, name: IconName, onClick: () => void, className = ""): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `mt-toggle mt-toggle--icon ${className}`.trim();
  button.setAttribute("aria-label", label);
  button.append(icon(name));
  tooltip(button, label);
  button.addEventListener("click", onClick);
  return button;
}

/**
 * Shows on/off state: `aria-pressed`, the accessible name ("Microphone: on"),
 * the icon (slashed when off, via CSS) and a tooltip with the action.
 */
export function setPressed(button: HTMLButtonElement, on: boolean): void {
  const label = button.dataset.label ?? "";
  button.setAttribute("aria-pressed", String(on));
  button.setAttribute("aria-label", `${label}: ${on ? "on" : "off"}`);
  tooltip(button, `Turn ${on ? "off" : "on"} ${label.toLowerCase()}`);
}
