import { isLanguage } from "../core/Languages";
import { parseScripts, SCRIPT_STORAGE_KEYS, type ScriptFamily, type Scripts } from "../core/ScriptChoice";
import { PLAIN, written, type Writing } from "../core/Writing";
import { drawWritten } from "./drawWritten";

/** The document event a script change sends (detail: the Scripts). */
export const SCRIPT_EVENT = "pali:script";

const FAMILIES = Object.keys(SCRIPT_STORAGE_KEYS) as ScriptFamily[];

/**
 * The script switches ([data-script-switch=indic|ja] radio groups: on the
 * Settings page and in the world's menu): Latin or Devanagari, and Japanese
 * or rōmaji, each kept per browser. Redraws every word marked
 * [data-script-text] (canonical text) with [data-script-lang] (and, in
 * Japanese, [data-script-reading]) in the chosen script, and marks its
 * language. A change is also sent to the document as a "pali:script" event
 * (detail: the scripts), for what draws its own words (the conversation
 * panel). +writing+ is how words are written on this page besides (which
 * French, how much Japanese the player reads).
 */
export const ScriptSwitch = {
  current(storage: Pick<Storage, "getItem"> | null = safeStorage()): Scripts {
    const stored = (family: ScriptFamily) => storage?.getItem(SCRIPT_STORAGE_KEYS[family]) ?? null;
    return parseScripts({ indic: stored("indic"), ja: stored("ja") });
  },

  mount(root: ParentNode = document, writing: Writing = PLAIN, storage: Storage | null = safeStorage()): void {
    let scripts = ScriptSwitch.current(storage);
    const show = () => {
      for (const family of FAMILIES) {
        for (const radio of root.querySelectorAll<HTMLInputElement>(`[data-script-switch=${family}] input[type=radio]`)) radio.checked = radio.value === scripts[family];
      }
      ScriptSwitch.redraw(root, { ...writing, ...scripts });
    };
    for (const group of root.querySelectorAll<HTMLElement>("[data-script-switch]")) {
      const family = group.dataset.scriptSwitch as ScriptFamily;
      group.addEventListener("change", (e) => {
        scripts = parseScripts({ ...scripts, [family]: (e.target as HTMLInputElement).value });
        try {
          storage?.setItem(SCRIPT_STORAGE_KEYS[family], scripts[family]);
        } catch {
          // Storage refused (private browsing): it still applies to this page.
        }
        show();
        document.dispatchEvent(new CustomEvent<Scripts>(SCRIPT_EVENT, { detail: scripts }));
      });
    }
    show();
  },

  redraw(root: ParentNode, writing: Writing): void {
    for (const el of root.querySelectorAll<HTMLElement>("[data-script-text]")) {
      const { scriptText, scriptLang, scriptReading } = el.dataset;
      if (isLanguage(scriptLang)) drawWritten(el, written({ text: scriptText!, reading: scriptReading ?? null }, scriptLang, writing));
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
