import { hearingTrouble } from "../../speech/core/Speaking";
import type { About } from "../../speech/Ears";
import type { PanelEars } from "../ConversationPanel";
import { el, inFrench } from "../sheet";

/**
 * A button to say something aloud, in French: pressed, it listens until you
 * stop (or press it again), and gives what was heard, or what went wrong,
 * in words. Null where nothing can listen: there's always another way.
 */
export function speakButton(ears: PanelEars | null, french: string, english: string, heard: (text: string) => void, news: (words: string, wrong: boolean) => void, about: () => Partial<About> = () => ({})): { button: HTMLButtonElement; cancel(): void } | null {
  if (!ears) return null;
  const button = el("button", { type: "button", className: "pl-button pl-castle__speak" });
  let busy = false;
  const draw = (listening: boolean): void => {
    button.setAttribute("aria-pressed", String(listening));
    button.classList.toggle("pl-shop__recording", listening);
    inFrench(button, listening ? "I've finished" : english).innerHTML = `<svg class="pl-icon" aria-hidden="true" focusable="false"><use href="#pl-icon-${listening ? "stop" : "mic"}"></use></svg>`;
    button.append(` ${listening ? "J'ai fini" : french}`);
  };
  const finish = async (): Promise<void> => {
    if (busy || !ears.listening) return;
    busy = true;
    draw(false);
    news("Listening to what you said…", false);
    try {
      heard((await ears.hear("fr", "")).canonical);
    } catch (error) {
      news(hearingTrouble(error instanceof Error ? error.message : ""), true);
    } finally {
      busy = false;
    }
  };
  button.addEventListener("click", () => {
    if (busy) return;
    if (ears.listening) return void finish();
    news("Wait… the microphone is opening.", false);
    ears.start((why) => {
      if (why === "finished") return void finish();
      ears.cancel();
      draw(false);
      news(hearingTrouble(why), true);
    }, undefined, about()).then(() => {
      draw(true);
      news("Listening… It stops by itself when you do.", false);
    }, (error: unknown) => news(hearingTrouble(error instanceof Error ? error.message : ""), true));
  });
  draw(false);
  return {
    button,
    cancel: () => {
      ears.cancel();
      draw(false);
    },
  };
}
