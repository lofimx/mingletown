import { DevicePanel, el } from "./DevicePanel";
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
    const micButton = toggleButton("Microphone", () => void media.setMic(!media.micOn));
    const cameraButton = toggleButton("Camera", () => void media.setCamera(!media.cameraOn));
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

export function toggleButton(label: string, onClick: () => void, short = label): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "mt-toggle";
  button.dataset.label = label;
  button.dataset.short = short;
  button.addEventListener("click", onClick);
  return button;
}

/**
 * Shows on/off state. The accessible name is always the full "Microphone: on";
 * narrow screens show a short visible label ("Mic: on").
 */
export function setPressed(button: HTMLButtonElement, on: boolean): void {
  const label = button.dataset.label ?? "";
  const state = on ? "on" : "off";
  button.setAttribute("aria-pressed", String(on));
  button.setAttribute("aria-label", `${label}: ${state}`);
  button.title = `Turn ${label.toLowerCase()} ${on ? "off" : "on"}`;
  const long = document.createElement("span");
  long.className = "mt-toggle__long";
  long.textContent = `${label}: ${state}`;
  const short = document.createElement("span");
  short.className = "mt-toggle__short";
  short.textContent = `${button.dataset.short ?? label}: ${state}`;
  button.replaceChildren(long, short);
}
