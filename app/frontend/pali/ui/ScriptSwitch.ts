import type { LanguageCode } from "../core/Script";
import { SCRIPT_STORAGE_KEY, parseScript, written, type ScriptKey } from "../core/ScriptChoice";

/** The document event a script change sends (detail: the ScriptKey). */
export const SCRIPT_EVENT = "pali:script";

/**
 * The script switch ([data-script-switch] radio groups: on the Settings page
 * and in the world's menu): Latin or Devanagari, kept per browser. Redraws
 * every word marked [data-script-text] (canonical text) with
 * [data-script-lang] in the chosen script, and marks its language. A change
 * is also sent to the document as a "pali:script" event (detail: the
 * script), for what draws its own words (the conversation panel).
 */
export const ScriptSwitch = {
  current(storage: Pick<Storage, "getItem"> | null = safeStorage()): ScriptKey {
    return parseScript(storage?.getItem(SCRIPT_STORAGE_KEY) ?? null);
  },

  mount(root: ParentNode = document, storage: Storage | null = safeStorage(), onChange: (script: ScriptKey) => void = () => {}): void {
    const show = (script: ScriptKey) => {
      for (const radio of root.querySelectorAll<HTMLInputElement>("[data-script-switch] input[type=radio]")) radio.checked = radio.value === script;
      ScriptSwitch.redraw(root, script);
    };
    for (const group of root.querySelectorAll<HTMLElement>("[data-script-switch]")) {
      group.addEventListener("change", (e) => {
        const script = parseScript((e.target as HTMLInputElement).value);
        try {
          storage?.setItem(SCRIPT_STORAGE_KEY, script);
        } catch {
          // Storage refused (private browsing): it still applies to this page.
        }
        show(script);
        onChange(script);
        document.dispatchEvent(new CustomEvent<ScriptKey>(SCRIPT_EVENT, { detail: script }));
      });
    }
    show(ScriptSwitch.current(storage));
  },

  redraw(root: ParentNode, script: ScriptKey): void {
    for (const el of root.querySelectorAll<HTMLElement>("[data-script-text]")) {
      const shown = written(el.dataset.scriptText!, el.dataset.scriptLang as LanguageCode, script);
      el.textContent = shown.text;
      el.lang = shown.lang;
    }
  },
};

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
