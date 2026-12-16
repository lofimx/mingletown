import { DevicePanel } from "./DevicePanel";
import { DevicePreferences } from "./DevicePreferences";
import { LocalMedia } from "./LocalMedia";
import { SpeakerOutput } from "./SpeakerOutput";

/**
 * The Settings page's "Audio and video" section. Nothing is captured until
 * you press "Test camera and microphone" (which asks for permission). Then the
 * shared DevicePanel shows a preview, level meter and device pickers, whose
 * choices are saved through DevicePreferences for every world. "Stop test"
 * releases the devices.
 */
export class DeviceSettings {
  private readonly media = new LocalMedia(new DevicePreferences());
  private readonly speaker = new SpeakerOutput();
  private panel: DevicePanel | null = null;

  constructor(private readonly root: HTMLElement) {
    this.speaker.follow(this.media);
    this.button("test").addEventListener("click", () => void this.start());
    this.button("stop").addEventListener("click", () => this.stop());
    window.addEventListener("pagehide", () => this.media.stop());
  }

  static mount(): void {
    const root = document.querySelector<HTMLElement>("[data-device-settings]");
    if (root) new DeviceSettings(root);
  }

  private async start(): Promise<void> {
    const error = this.root.querySelector<HTMLElement>("[data-device-error]")!;
    if (!this.media.supported) {
      error.textContent = "This browser can't use a camera or microphone.";
      error.hidden = false;
      return;
    }
    error.hidden = true;
    await this.media.start(true, true);
    this.panel?.dispose();
    this.panel = new DevicePanel(this.media, this.speaker);
    this.root.querySelector("[data-device-panel]")!.replaceChildren(this.panel.element);
    this.button("test").hidden = true;
    const stop = this.button("stop");
    stop.hidden = false;
    if (this.media.error) {
      error.textContent = this.media.error;
      error.hidden = false;
    }
    this.root.querySelector<HTMLElement>("[data-device-panel] select")?.focus();
  }

  private stop(): void {
    this.panel?.dispose();
    this.panel = null;
    this.media.stop();
    this.root.querySelector("[data-device-panel]")!.replaceChildren();
    this.button("stop").hidden = true;
    const test = this.button("test");
    test.hidden = false;
    test.focus();
  }

  private button(name: "test" | "stop"): HTMLButtonElement {
    return this.root.querySelector<HTMLButtonElement>(`[data-device-${name}]`)!;
  }
}
