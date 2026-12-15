import { AudioMeter } from "./AudioMeter";
import type { DeviceKind } from "./DeviceList";
import type { LocalMedia } from "./LocalMedia";
import { SpeakerOutput } from "./SpeakerOutput";

const LABELS: Record<DeviceKind, string> = { audioinput: "Microphone", audiooutput: "Speaker", videoinput: "Camera" };

/**
 * Camera preview, mic level meter, and microphone/speaker/camera pickers, in
 * the style of Meet/Zoom device settings. Used by the pre-join check and the
 * in-call device dialog.
 */
export class DevicePanel {
  readonly element: HTMLElement;
  private readonly selects = new Map<DeviceKind, HTMLSelectElement>();
  private readonly preview: HTMLVideoElement;
  private readonly meter: AudioMeter;
  private readonly hint: HTMLElement;
  private meterTrack: MediaStreamTrack | null = null;
  private readonly unsubscribe: () => void;

  constructor(private readonly media: LocalMedia, private readonly speaker: SpeakerOutput) {
    this.element = el("div", "mt-devices");

    const previewBox = el("div", "mt-devices__preview");
    this.preview = document.createElement("video");
    this.preview.muted = true;
    this.preview.autoplay = true;
    this.preview.playsInline = true;
    this.preview.srcObject = media.preview;
    previewBox.append(this.preview, el("span", "mt-devices__camera-off", "Camera is off"));

    const fields = el("div", "mt-devices__fields");
    const meterEl = el("div", "mt-meter");
    meterEl.setAttribute("role", "meter");
    meterEl.setAttribute("aria-label", "Microphone level");
    meterEl.setAttribute("aria-valuemin", "0");
    meterEl.setAttribute("aria-valuemax", "100");
    meterEl.setAttribute("aria-valuenow", "0");
    meterEl.append(el("span"));
    this.meter = new AudioMeter(meterEl);
    for (const kind of ["audioinput", "audiooutput", "videoinput"] as const) {
      if (kind === "audiooutput" && !SpeakerOutput.supported) continue;
      const field = el("label", "mt-devices__field");
      const select = document.createElement("select");
      select.dataset.kind = kind;
      select.addEventListener("change", () => void media.select(kind, select.value || null));
      this.selects.set(kind, select);
      field.append(el("span", "mt-devices__label", LABELS[kind]), select);
      fields.append(field);

      if (kind === "audioinput") fields.append(meterEl);
      if (kind === "audiooutput") {
        const test = el("button", "mt-button-secondary", "Test speaker") as HTMLButtonElement;
        test.type = "button";
        test.addEventListener("click", () => void speaker.playTestSound());
        fields.append(test);
      }
    }
    this.hint = el("p", "mt-devices__hint");
    this.hint.setAttribute("role", "status");
    fields.append(this.hint);

    this.element.append(previewBox, fields);
    this.unsubscribe = media.onChange(() => this.render());
    this.render();
  }

  dispose(): void {
    this.unsubscribe();
    this.meter.stop();
  }

  private render(): void {
    for (const [kind, select] of this.selects) {
      const options = this.media.devices.options(kind);
      // Rebuild only when the device list changes, so an open dropdown isn't reset.
      const signature = JSON.stringify(options);
      if (select.dataset.options !== signature) {
        select.dataset.options = signature;
        select.replaceChildren(
          ...options.map((o) => {
            const option = document.createElement("option");
            option.value = o.id ?? "";
            option.textContent = o.label;
            return option;
          }),
        );
      }
      select.value = this.media.selection.get(kind) ?? "";
    }
    this.element.dataset.camera = String(this.media.cameraOn);
    const audio = this.media.track("audio");
    if (audio !== this.meterTrack) {
      this.meterTrack = audio;
      this.meter.follow(audio);
    }
    this.hint.textContent =
      this.media.error ??
      (this.media.devices.labelled ? "" : "Device names appear once you allow camera and microphone access.");
    this.element.dataset.videoTrack = this.media.track("video")?.label ?? "";
  }
}

export function el(tag: string, className?: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
