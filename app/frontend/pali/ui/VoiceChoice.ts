import { ENGINE_KEY } from "../speech/core/Speaking";

/**
 * The choice of voice engine on the Settings page ([data-voice-choice], a
 * radio group: "" for the defaults), kept per browser: how fast an engine is
 * depends on the computer. The world reads it when it opens.
 */
export const VoiceChoice = {
  current(storage: Pick<Storage, "getItem"> | null = safeStorage()): string | null {
    return storage?.getItem(ENGINE_KEY) || null;
  },

  mount(root: ParentNode = document, storage: Storage | null = safeStorage()): void {
    const group = root.querySelector<HTMLElement>("[data-voice-choice]");
    if (!group) return;
    const radios = [...group.querySelectorAll<HTMLInputElement>("input[type=radio]")];
    const chosen = radios.find((r) => r.value === (VoiceChoice.current(storage) ?? "")) ?? radios.find((r) => r.value === "");
    if (chosen) chosen.checked = true;
    group.addEventListener("change", (e) => {
      const { value } = e.target as HTMLInputElement;
      if (value === "") storage?.removeItem(ENGINE_KEY);
      else storage?.setItem(ENGINE_KEY, value);
    });
  },
};

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
