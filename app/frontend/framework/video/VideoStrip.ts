import { el } from "../media/DevicePanel";
import type { LocalMedia } from "../media/LocalMedia";
import type { SpeakerOutput } from "../media/SpeakerOutput";
import type { MediaState } from "./Negotiation";

const ENLARGED_KEY = "mt:enlarged";

/**
 * Call tiles along the bottom of the screen: other participants on the left,
 * you on the right. Click a tile to enlarge it (remembered per browser).
 * Tiles expose data-tile / data-connected / data-mic / data-camera.
 */
export class VideoStrip {
  private readonly others: HTMLElement;
  private readonly self: HTMLElement;
  private readonly tiles = new Map<string, HTMLElement>();
  private readonly enlarged: Set<string>;

  constructor(
    root: HTMLElement,
    private readonly localUsername: string,
    private readonly media: LocalMedia,
    private readonly speaker: SpeakerOutput,
    private readonly avatarFor: (username: string) => string | null,
  ) {
    this.enlarged = loadEnlarged();
    this.others = el("div", "mt-strip mt-strip--others");
    this.self = el("div", "mt-strip mt-strip--self");
    this.others.setAttribute("role", "group");
    this.others.setAttribute("aria-label", "Call participants");
    root.append(this.others, this.self);

    const selfTile = this.tile(localUsername, true);
    const video = selfTile.querySelector("video")!;
    video.muted = true;
    video.srcObject = media.preview;
    this.self.append(selfTile);
    media.onChange(() => this.setMediaState(localUsername, { mic: media.micOn, camera: media.cameraOn }));
    this.setMediaState(localUsername, { mic: media.micOn, camera: media.cameraOn });
    this.setInCall(false);
  }

  setInCall(inCall: boolean): void {
    this.self.hidden = !inCall;
  }

  addRemote(username: string, stream: MediaStream): void {
    this.remove(username);
    const tile = this.tile(username, false);
    const video = tile.querySelector("video")!;
    video.srcObject = stream;
    this.speaker.attach(video);
    tile.dataset.connected = "false";
    this.others.append(tile);
  }

  setConnected(username: string): void {
    const tile = this.tiles.get(key(username));
    if (tile) tile.dataset.connected = "true";
  }

  setMediaState(username: string, state: MediaState): void {
    const tile = this.tiles.get(key(username));
    if (!tile) return;
    tile.dataset.mic = String(state.mic);
    tile.dataset.camera = String(state.camera);
    tile.querySelector(".mt-tile__muted")!.toggleAttribute("hidden", state.mic);
  }

  remove(username: string): void {
    const tile = this.tiles.get(key(username));
    if (!tile || username.toLowerCase() === this.localUsername.toLowerCase()) return;
    const video = tile.querySelector("video")!;
    this.speaker.detach(video);
    video.srcObject = null;
    tile.remove();
    this.tiles.delete(key(username));
  }

  private tile(username: string, isSelf: boolean): HTMLElement {
    const tile = el("figure", "mt-tile");
    tile.dataset.tile = username;
    tile.dataset.camera = "false";
    tile.dataset.mic = "true";
    if (this.enlarged.has(key(username))) tile.classList.add("mt-tile--enlarged");
    const video = document.createElement("video");
    video.autoplay = true;
    video.playsInline = true;
    if (isSelf) video.classList.add("mt-tile__mirror");
    const avatar = el("div", "mt-tile__avatar");
    const src = this.avatarFor(username);
    if (src) {
      const img = document.createElement("img");
      img.src = src;
      img.alt = "";
      avatar.append(img);
    }
    const caption = el("figcaption", undefined, isSelf ? `${username} (you)` : username);
    const muted = el("span", "mt-tile__muted", "muted");
    muted.hidden = true;
    caption.append(muted);
    tile.append(video, avatar, caption);
    tile.addEventListener("click", () => this.toggleEnlarged(username, tile));
    this.tiles.set(key(username), tile);
    return tile;
  }

  private toggleEnlarged(username: string, tile: HTMLElement): void {
    const on = tile.classList.toggle("mt-tile--enlarged");
    if (on) this.enlarged.add(key(username));
    else this.enlarged.delete(key(username));
    try {
      localStorage.setItem(ENLARGED_KEY, JSON.stringify([...this.enlarged]));
    } catch {
      // not persisted
    }
  }
}

function loadEnlarged(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(ENLARGED_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

function key(username: string): string {
  return username.toLowerCase();
}
