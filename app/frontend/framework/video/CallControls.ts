import { DevicePanel, el } from "../media/DevicePanel";
import type { LocalMedia } from "../media/LocalMedia";
import { setPressed, toggleButton } from "../media/PreJoin";
import type { SpeakerOutput } from "../media/SpeakerOutput";

/**
 * Bottom-centre control bar: mic and camera toggles, a device settings dialog,
 * and "Leave call" while you're in a call that can be left.
 */
export class CallControls {
  private readonly leaveButton: HTMLButtonElement;
  private readonly openDialog: () => void;
  onLeave: () => void = () => {};

  constructor(root: HTMLElement, media: LocalMedia, speaker: SpeakerOutput) {
    const bar = el("div", "mt-controls");
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", "Call controls");
    const mic = toggleButton("Microphone", () => void media.setMic(!media.micOn), "Mic");
    const camera = toggleButton("Camera", () => void media.setCamera(!media.cameraOn), "Cam");
    const devices = el("button", "mt-toggle", "Devices") as HTMLButtonElement;
    devices.type = "button";
    devices.setAttribute("aria-haspopup", "dialog");
    this.leaveButton = el("button", "mt-toggle mt-toggle--danger", "Leave") as HTMLButtonElement;
    this.leaveButton.setAttribute("aria-label", "Leave call");
    this.leaveButton.type = "button";
    this.leaveButton.hidden = true;
    this.leaveButton.addEventListener("click", () => this.onLeave());
    bar.append(mic, camera, devices, this.leaveButton);
    root.append(bar);

    const dialog = document.createElement("dialog");
    dialog.className = "mt-dialog";
    dialog.setAttribute("aria-label", "Audio and video settings");
    const close = el("button", "mt-button-secondary", "Done") as HTMLButtonElement;
    close.type = "button";
    close.addEventListener("click", () => dialog.close());
    root.append(dialog);
    let panel: DevicePanel | null = null;
    this.openDialog = () => {
      panel?.dispose();
      panel = new DevicePanel(media, speaker);
      dialog.replaceChildren(el("h2", undefined, "Audio and video"), panel.element, close);
      dialog.showModal();
    };
    devices.addEventListener("click", this.openDialog);
    dialog.addEventListener("close", () => {
      panel?.dispose();
      panel = null;
    });

    const sync = () => {
      setPressed(mic, media.micOn);
      setPressed(camera, media.cameraOn);
    };
    media.onChange(sync);
    sync();
  }

  /** Opens the audio/video settings dialog (also reachable from a world's menu). */
  openDevices(): void {
    this.openDialog();
  }

  setLeavable(leavable: boolean): void {
    this.leaveButton.hidden = !leavable;
  }
}
