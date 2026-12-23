import { DevicePanel, el } from "./DevicePanel";
import { icon, type IconName } from "../ui/icons";
import { tooltip } from "../ui/Tooltip";
import type { JoinChoice } from "./DevicePreferences";
import type { LocalMedia } from "./LocalMedia";
import type { SpeakerOutput } from "./SpeakerOutput";

/**
 * Asks for the camera and mic when a call starts (MediaGate decides when):
 * a Meet-style check with a preview, level meter, device pickers, mic and
 * camera toggles, then "Join call" or "Join without camera and mic" (also
 * Escape). The call has already started; this only says what you send.
 * Focus goes back where it was when it closes.
 */
export class MediaPrompt {
  static async ask(host: HTMLElement, who: string, media: LocalMedia, speaker: SpeakerOutput): Promise<JoinChoice> {
    const returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // A native modal <dialog>: it traps focus and makes the page behind it inert.
    const dialog = document.createElement("dialog");
    dialog.className = "mt-prejoin";
    dialog.dataset.testid = "media-prompt";
    dialog.setAttribute("aria-labelledby", "mt-prejoin-title");
    const heading = el("h2", undefined, `Turn on your camera and mic for your call with ${who}?`);
    heading.id = "mt-prejoin-title";
    const panel = new DevicePanel(media, speaker);
    const toggles = el("div", "mt-prejoin__toggles");
    const micButton = iconToggle("Microphone", "mic", "mic-off", () => void media.setMic(!media.micOn));
    const cameraButton = iconToggle("Camera", "camera", "camera-off", () => void media.setCamera(!media.cameraOn));
    toggles.append(micButton, cameraButton);
    const join = el("button", "mt-button-primary", "Join call") as HTMLButtonElement;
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
    // The preview: answering waits for it, so a quick answer isn't undone when the camera starts late.
    const starting = media.start(true, true);
    // Start at the heading, so screen readers hear what this is and the top
    // isn't scrolled away on small screens; Tab reaches the controls.
    heading.tabIndex = -1;
    heading.focus();

    const choice = await new Promise<JoinChoice>((resolve) => {
      const withoutMedia = async () => {
        await starting;
        await media.setMic(false);
        await media.setCamera(false);
        resolve({ mic: false, camera: false });
      };
      join.addEventListener("click", () => void starting.then(() => resolve({ mic: media.micOn, camera: media.cameraOn })));
      without.addEventListener("click", () => void withoutMedia());
      dialog.addEventListener("cancel", (e) => {
        e.preventDefault(); // closed below, once the camera is off
        void withoutMedia();
      });
    });
    unsubscribe();
    panel.dispose();
    dialog.close();
    dialog.remove();
    returnTo?.focus({ preventScroll: true });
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
