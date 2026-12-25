import type { LanguageCode } from "../core/Languages";
import type { EngineInfo } from "./core/Registry";
import { Cancelled, type SpeakRequest, type Speech, type TtsEngine, type Voice } from "./types";

/**
 * An engine in a worker, so making a line (seconds, for Kitten Mini) never
 * freezes the world: RemoteEngine asks from the page, serve answers in the
 * worker. One line is made at a time, in order; cancel drops those waiting
 * and stops the one being made at its next sentence.
 */
type Ask = { id: number } & ({ voices: LanguageCode } | { speak: SpeakRequest });
type Order = Ask | { cancel: true };
type Answer = { id: number } & ({ value: unknown } | { error: string; cancelled: boolean });

/** One end of a worker's channel. */
export interface Port {
  postMessage(message: unknown): void;
  onmessage: ((event: MessageEvent) => void) | null;
}

export interface CancellableEngine {
  voices(language: LanguageCode): Promise<Voice[]>;
  speak(request: SpeakRequest, wanted: () => boolean): Promise<Speech>;
}

export function serve(port: Port, engine: CancellableEngine): void {
  let epoch = 0;
  let last: Promise<unknown> = Promise.resolve();
  const answer = (id: number, work: Promise<unknown>) =>
    work.then(
      (value) => port.postMessage({ id, value } satisfies Answer),
      (e: unknown) => port.postMessage({ id, error: e instanceof Error ? e.message : String(e), cancelled: e instanceof Cancelled } satisfies Answer),
    );
  port.onmessage = ({ data }: MessageEvent<Order>) => {
    if ("cancel" in data) epoch++;
    else if ("voices" in data) void answer(data.id, engine.voices(data.voices));
    else {
      const asked = epoch;
      const wanted = () => asked === epoch;
      const made = last.then(() => {
        if (!wanted()) throw new Cancelled();
        return engine.speak(data.speak, wanted);
      });
      last = made.catch(() => {});
      void answer(data.id, made);
    }
  };
}

export class RemoteEngine implements TtsEngine {
  private port: Port | null = null;
  private next = 0;
  private readonly waiting = new Map<number, { resolve: (value: never) => void; reject: (error: Error) => void }>();

  /** +open+ starts the worker, when the engine is first asked for anything. */
  constructor(readonly info: EngineInfo, private readonly open: (failed: (why: string) => void) => Port) {}

  voices(language: LanguageCode): Promise<Voice[]> {
    return this.ask({ voices: language });
  }

  speak(request: SpeakRequest): Promise<Speech> {
    return this.ask({ speak: request });
  }

  cancel(): void {
    if (this.waiting.size > 0) this.port?.postMessage({ cancel: true } satisfies Order);
  }

  private ask<T>(what: { voices: LanguageCode } | { speak: SpeakRequest }): Promise<T> {
    this.port ??= this.started();
    const id = this.next++;
    return new Promise<T>((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      this.port!.postMessage({ id, ...what });
    });
  }

  private started(): Port {
    const port = this.open((why) => {
      this.port = null; // the next line starts another
      for (const { reject } of this.waiting.values()) reject(new Error(why));
      this.waiting.clear();
    });
    port.onmessage = ({ data }: MessageEvent<Answer>) => {
      const asked = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if ("value" in data) asked?.resolve(data.value as never);
      else asked?.reject(data.cancelled ? new Cancelled() : new Error(data.error));
    };
    return port;
  }
}
