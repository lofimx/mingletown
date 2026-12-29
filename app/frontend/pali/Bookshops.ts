import type { QuestOutcome } from "./core/Items";
import { parseOutcome } from "./core/Items";
import { parseRecited, parseWall, type Library } from "./core/Library";
import { keepsRecordings } from "./speech/Ears";
import { Recorder } from "./speech/Recorder";
import { DrawingBoard, type Judged } from "./ui/DrawingBoard";
import { GalleryDialog } from "./ui/GalleryDialog";
import { RecitalDialog, type Stage } from "./ui/RecitalDialog";
import { StoryDialog } from "./ui/StoryDialog";

const TAKE_SECONDS = 60; // RecitalsController::MAX_SECONDS

export interface BookshopConfig {
  readonly recitalsUrl: string;
  readonly drawingsUrl: string;
  readonly username: string;
  /** Whether the server can listen (and look). */
  readonly listens: boolean;
}

/** What the bookshops need of the world (PaliGame). */
export interface Reader {
  /** Where you stand, for the server to know you're there. */
  arrive(): void;
  finishedStory(): void;
  quest(outcome: QuestOutcome): void;
  /** Back to the world, when a sheet closes. */
  leave(): void;
  readonly voice: { speak(text: string): void; stop(): void } | null;
}

/**
 * Capharnaüm's bookshops, in the browser: the stage where you read aloud
 * (RecitalDialog), the story (StoryDialog), the easel (DrawingBoard) and the
 * wall (GalleryDialog). Only on a map that has them (Pali::Library).
 */
export class Bookshops {
  private readonly sheets: Partial<Record<string, { dialog: HTMLDialogElement; open(): unknown }>> = {};

  constructor(host: HTMLElement, library: Library, private readonly config: BookshopConfig, private readonly reader: Reader) {
    if (library.passages.length > 0) {
      const recital = new RecitalDialog(host, library.passages, config.listens ? stage() : null);
      recital.perform = async (passage, take) => {
        const body = form({ passage: passage.id, ...("text" in take ? { text: take.text } : {}) });
        if ("audio" in take) {
          body.set("audio", take.audio, "reading.wav");
          body.set("keep", keepsRecordings() ? "1" : "0");
        }
        return parseRecited(await this.ask("POST", config.recitalsUrl, body));
      };
      recital.onDone = ({ quest }) => quest && reader.quest(quest);
      this.sheets.recital = recital;
    }
    if (library.story) {
      const story = new StoryDialog(host, library.story, reader.voice);
      story.onFinished = () => reader.finishedStory();
      const board = new DrawingBoard(host, library.story, config.username);
      board.send = (made) => this.judge(made);
      board.onHung = ({ quest }) => quest && reader.quest(quest);
      const gallery = new GalleryDialog(host);
      gallery.load = async () => parseWall(await this.ask("GET", config.drawingsUrl));
      gallery.takeDown = async (id) => void (await this.ask("DELETE", `${config.drawingsUrl}/${id}`));
      Object.assign(this.sheets, { story, draw: board, gallery });
    }
    for (const sheet of Object.values(this.sheets)) sheet?.dialog.addEventListener("close", () => reader.leave());
  }

  /** Opens what +kind+ of thing is used (a usable's kind); false if there's no such thing here. */
  open(kind: string): boolean {
    const sheet = this.sheets[kind];
    if (!sheet) return false;
    this.reader.arrive();
    void sheet.open();
    return true;
  }

  private async judge(made: { image: Blob } | { words: string }): Promise<Judged> {
    const body = form("words" in made ? { words: made.words } : {});
    if ("image" in made) body.set("image", made.image, "drawing.png");
    const j = (await this.ask("POST", this.config.drawingsUrl, body)) as Record<string, unknown>;
    return { hung: j.hung === true, comment: String(j.comment ?? ""), commentEnglish: String(j.comment_english ?? ""), quest: parseOutcome(j.quest) };
  }

  /** The server's answer; or an error whose message is its short word for what's wrong (core/Library's shopTrouble). */
  private async ask(method: string, url: string, body?: FormData): Promise<unknown> {
    const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? "";
    const response = await fetch(url, { method, body, headers: { Accept: "application/json", "X-CSRF-Token": csrf } });
    const json = (await response.json().catch(() => null)) as { error?: unknown } | null;
    if (!response.ok) throw new Error(typeof json?.error === "string" ? json.error : String(response.status));
    return json;
  }
}

function form(fields: Record<string, string>): FormData {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.set(name, value);
  return body;
}

/** The microphone, for one take at a time; null where the browser can't record. */
function stage(): Stage | null {
  if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices) return null;
  const recorder = new Recorder();
  let timer = 0;
  let ready = false; // a press while it opens mustn't stop it
  return {
    get recording() { return ready && recorder.recording; },
    async start(onLimit) {
      ready = false;
      await recorder.start().catch((error: Error) => { throw error.message === "cancelled" ? error : new Error("microphone"); });
      ready = true;
      window.clearTimeout(timer);
      timer = window.setTimeout(onLimit, TAKE_SECONDS * 1000 - 500);
    },
    async stop() {
      window.clearTimeout(timer);
      const { wav, seconds } = await recorder.stop();
      if (seconds < 1) throw new Error("nothing");
      return wav;
    },
    cancel() {
      window.clearTimeout(timer);
      recorder.cancel();
    },
  };
}
