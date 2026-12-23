import type { DevicePreferences, JoinChoice } from "./DevicePreferences";
import type { LocalMedia } from "./LocalMedia";
import { MediaPrompt } from "./MediaPrompt";
import type { SpeakerOutput } from "./SpeakerOutput";

/**
 * Whether to ask for the camera and mic as a call starts (pure): when you
 * haven't been asked this browser session, or were asked and turned both off
 * (Steven, 2026-12-22: ask again at the next call). Turning either on is
 * kept for the session.
 */
export function shouldAsk(choice: JoinChoice | null): boolean {
  return !choice || (!choice.mic && !choice.camera);
}

type Ask = (host: HTMLElement, who: string, media: LocalMedia, speaker: SpeakerOutput) => Promise<JoinChoice>;

/**
 * Camera and mic on first use: nothing is asked when you arrive on a map.
 * When a call starts (you click someone, walk up to them, share a room call,
 * someone calls you, or you talk to an NPC), the gate asks with MediaPrompt,
 * or starts what you turned on earlier this session without asking. The call
 * never waits: tracks are swapped in as they start (PeerMesh).
 */
export class MediaGate {
  private asking = false;
  /** Asked, started or switched on here: from then on, what's on is what's kept. */
  private engaged = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly media: LocalMedia,
    private readonly speaker: SpeakerOutput,
    private readonly prefs: DevicePreferences,
    private readonly ask: Ask = MediaPrompt.ask,
  ) {
    media.onChange(() => this.changed());
  }

  /** A call with +who+ is starting (you weren't in one). */
  callStarting(who: string): void {
    if (this.asking || this.media.micOn || this.media.cameraOn) return;
    const remembered = this.prefs.loadJoinChoice();
    if (remembered && !shouldAsk(remembered) && !this.engaged) {
      this.engaged = true;
      void this.media.start(remembered.mic, remembered.camera);
      return;
    }
    this.asking = true;
    void this.ask(this.host, who, this.media, this.speaker).then((choice) => {
      this.asking = false;
      this.engaged = true;
      this.prefs.saveJoinChoice(choice);
    });
  }

  /**
   * What you switch with the call controls is kept. Before anything was
   * asked or started here, only switching something on counts (so a page
   * that hasn't started the camera yet doesn't forget the session's choice);
   * the prompt's preview isn't a choice until it's answered.
   */
  private changed(): void {
    if (this.asking) return;
    const choice = { mic: this.media.micOn, camera: this.media.cameraOn };
    if (!this.engaged && !choice.mic && !choice.camera) return;
    this.engaged = true;
    this.prefs.saveJoinChoice(choice);
  }
}
