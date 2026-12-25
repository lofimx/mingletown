import type { MapUsable } from "../../framework/grid/Usables";
import {
  chooseLanguage, ERA_LANGUAGES, isWord, LANGUAGE_NAMES, languageStorageKey, parseLine, parseToken, shown, spaced,
  type Line, type Token,
} from "../core/Conversation";
import type { EraKey } from "../core/MapData";
import type { LanguageCode } from "../core/Script";
import { written, type ScriptKey } from "../core/ScriptChoice";
import { hearingTrouble, parseVoice, VOICE_KEY, voiceOn, type NpcVoice } from "../speech/core/Speaking";

/** What speaks NPC lines aloud (speech/WorldVoice). */
export interface PanelVoice {
  canSpeak(code: LanguageCode): boolean;
  speak(text: string, code: LanguageCode, voice: NpcVoice | null, options?: { slow?: boolean }): Promise<void>;
  stop(): void;
}

/** What hears the learner (speech/WorldVoice's Ears). */
export interface PanelEars {
  readonly listening: boolean;
  start(onLimit: () => void): Promise<void>;
  hear(code: LanguageCode, npc: string): Promise<{ canonical: string }>;
  cancel(): void;
}

/** Someone to talk to: the map's npc usable, with its persona and names (Pali::Usables). */
export interface Npc {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  /** Their name in each of the era's languages (canonical text). */
  readonly names: Readonly<Partial<Record<LanguageCode, string>>>;
  /** How they sound (Pali::Persona#voice). */
  readonly voice: NpcVoice | null;
}

/** An npc usable from the map's usables, or null if it isn't one. */
export function npcOf(json: unknown): Npc | null {
  if (typeof json !== "object" || json === null) return null;
  const u = json as Partial<MapUsable> & Record<string, unknown>;
  if (u.kind !== "npc" || typeof u.npc !== "string" || !Number.isInteger(u.x) || !Number.isInteger(u.z)) return null;
  const names: Partial<Record<LanguageCode, string>> = {};
  if (typeof u.names === "object" && u.names !== null) {
    for (const [code, name] of Object.entries(u.names)) if (typeof name === "string") names[code as LanguageCode] = name;
  }
  return { id: u.npc, x: u.x as number, z: u.z as number, names, voice: parseVoice(u.voice) };
}

const MAX_MESSAGE = 300; // Pali::TalkConfig max_message
/** Whether what push-to-talk hears is said at once ("now") or put in the box to check (anything else), per browser. */
const SEND_KEY = "pali.voice.send";
const QUIET_MS = 1000;

/**
 * Talking with an NPC (plans/2026-12-24-pali-first-pass.md, phase 5): a
 * native modal dialog, like signs, beside the world. Its header names the
 * NPC in the chosen language and script, with the era's two languages as a
 * radio group (remembered per browser per era). The conversation is a
 * role=log of finished lines; a reply streams in word by word below it (not
 * live: the finished line is read once), with "… is speaking" in the
 * dialog's own status region (the page's announcer is inert behind a modal).
 * Every NPC word is a button opening its gloss (word, dictionary form,
 * meaning, grammar) in a popover. Escape closes the gloss, then the dialog,
 * and focus goes back to the world.
 *
 * Voice (phase 7), never required: NPC replies are spoken as they finish
 * (a switch in the header turns voices off, remembered per browser), and
 * each NPC line can be heard again, slowly. The microphone button records
 * what the learner says (press, speak, press again); what was heard goes
 * into the text box, in their script, for them to check and Say, or (an
 * option under the box, remembered per browser) is said straight away.
 * Typing always works.
 */
export class ConversationPanel {
  private readonly dialog: HTMLDialogElement;
  private readonly portrait: HTMLImageElement;
  private readonly title: HTMLElement;
  private readonly languages: HTMLFieldSetElement;
  private readonly log: HTMLDivElement;
  private readonly typing: HTMLParagraphElement;
  private readonly status: HTMLParagraphElement;
  private readonly form: HTMLFormElement;
  private readonly input: HTMLInputElement;
  private readonly inputLabel: HTMLLabelElement;
  private readonly gloss: HTMLDivElement;
  private readonly voiceSwitch: HTMLButtonElement;
  private readonly mic: HTMLButtonElement;
  private glossFor: HTMLButtonElement | null = null;
  private readonly sendNow: HTMLInputElement;
  private speaking: boolean;
  private hearing = false;
  private npc: Npc | null = null;
  private lines: Line[] = [];
  private streaming: Token[] = [];
  private pending = false;
  private language: LanguageCode;
  /** A reply's words, then the reply (npc_reply), go here too: the world turns the NPC and plays its gesture. */
  onReply: (npc: string, line: Line) => void = () => {};
  onClose: () => void = () => {};

  constructor(
    host: HTMLElement,
    private readonly era: EraKey,
    private readonly assetsUrl: string,
    private script: ScriptKey,
    private readonly perform: (action: string, data: Record<string, unknown>) => void,
    private readonly voice: PanelVoice | null = null,
    private readonly ears: PanelEars | null = null,
    private readonly storage: Storage | null = safeStorage(),
  ) {
    this.language = chooseLanguage(this.read(languageStorageKey(era)), era);
    this.speaking = voiceOn(this.read(VOICE_KEY));

    this.dialog = el("dialog", "pl-talk");
    this.dialog.setAttribute("aria-labelledby", "pl-talk-title");
    this.dialog.dataset.testid = "conversation";
    this.dialog.addEventListener("close", () => this.closed());

    const header = el("header", "pl-talk__header");
    this.portrait = el("img", "pl-talk__portrait");
    this.portrait.alt = "";
    this.portrait.width = this.portrait.height = 56;
    this.title = el("h2", "pl-talk__title");
    this.title.id = "pl-talk-title";
    this.title.tabIndex = -1;
    const close = el("button", "pl-icon-button pl-talk__close");
    close.type = "button";
    close.setAttribute("aria-label", "Close");
    close.title = "Close";
    close.append(closeIcon());
    close.addEventListener("click", () => this.dialog.close());
    this.voiceSwitch = el("button", "pl-icon-button pl-talk__voice");
    this.voiceSwitch.type = "button";
    this.voiceSwitch.setAttribute("aria-label", "Voices");
    this.voiceSwitch.hidden = voice === null;
    this.voiceSwitch.addEventListener("click", () => this.setSpeaking(!this.speaking));
    this.renderVoiceSwitch();
    header.append(this.portrait, this.title, this.voiceSwitch, close);

    this.languages = el("fieldset", "pl-talk__languages");
    const legend = el("legend", "mt-sr-only");
    legend.textContent = "Speak in";
    this.languages.append(legend);
    for (const code of ERA_LANGUAGES[era]) {
      const label = el("label", "pl-talk__language");
      const radio = el("input");
      radio.type = "radio";
      radio.name = "pl-talk-language";
      radio.value = code;
      label.append(radio, ` ${LANGUAGE_NAMES[code]}`);
      this.languages.append(label);
    }
    this.languages.addEventListener("change", (e) => this.chooseLanguage((e.target as HTMLInputElement).value as LanguageCode));

    this.log = el("div", "pl-talk__log");
    this.log.setAttribute("role", "log");
    this.log.addEventListener("click", (e) => {
      const word = (e.target as Element).closest<HTMLButtonElement>("button.pl-word");
      if (word) this.showGloss(word);
      const again = (e.target as Element).closest<HTMLButtonElement>("button.pl-talk__replay");
      if (again) this.replay(again);
    });
    this.typing = el("p", "pl-talk__typing");
    this.typing.setAttribute("aria-hidden", "true"); // read once it's finished, from the log
    this.typing.hidden = true;
    this.status = el("p", "pl-talk__status");
    this.status.setAttribute("role", "status");

    this.form = el("form", "pl-talk__form");
    this.inputLabel = el("label", "pl-talk__label");
    this.inputLabel.htmlFor = "pl-talk-input";
    this.input = el("input", "pl-talk__input");
    this.input.id = "pl-talk-input";
    this.input.autocomplete = "off";
    this.input.maxLength = MAX_MESSAGE;
    this.input.setAttribute("autocapitalize", "off");
    this.input.spellcheck = false;
    const say = el("button", "pl-button pl-talk__say");
    say.type = "submit";
    say.textContent = "Say";
    this.mic = el("button", "pl-icon-button pl-talk__mic");
    this.mic.type = "button";
    this.mic.setAttribute("aria-label", "Speak");
    this.mic.title = "Speak: press, say your line, press again";
    this.mic.setAttribute("aria-pressed", "false");
    this.mic.append(icon("mic"));
    this.mic.hidden = ears === null;
    this.mic.addEventListener("click", () => void this.toggleListening());
    // Spoken lines go into the box to check (the default), or are said at once.
    const option = el("label", "pl-talk__option");
    this.sendNow = el("input");
    this.sendNow.type = "checkbox";
    this.sendNow.checked = this.read(SEND_KEY) === "now";
    this.sendNow.addEventListener("change", () => this.write(SEND_KEY, this.sendNow.checked ? "now" : "check"));
    option.append(this.sendNow, " Say what's heard straight away, without checking it");
    option.hidden = ears === null;
    this.form.append(this.inputLabel, this.input, this.mic, say, option);
    this.form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.send();
    });

    this.gloss = el("div", "pl-gloss");
    this.gloss.popover = "auto";
    this.gloss.id = "pl-gloss";
    this.gloss.setAttribute("role", "dialog");
    this.gloss.setAttribute("aria-labelledby", "pl-gloss-word");
    this.gloss.tabIndex = -1;
    this.gloss.dataset.testid = "gloss";
    this.gloss.addEventListener("toggle", (e) => {
      if ((e as ToggleEvent).newState === "open") return;
      this.glossFor?.setAttribute("aria-expanded", "false");
      if (this.gloss.contains(document.activeElement) || document.activeElement === this.gloss) this.glossFor?.focus();
      this.glossFor = null;
    });

    const note = el("p", "pl-talk__note");
    note.textContent = ears
      ? "The people here are played by an AI model. What you say to them is kept, and sent to it. Speaking sends your voice to a speech recogniser; the recording isn't kept."
      : "The people here are played by an AI model. What you say to them is kept, and sent to it.";

    this.dialog.append(header, this.languages, this.log, this.typing, this.status, this.form, note, this.gloss);
    host.append(this.dialog);
  }

  get isOpen(): boolean {
    return this.dialog.open;
  }

  /** Opens the conversation with +npc+ and asks the server for what was said before. */
  open(npc: Npc): void {
    if (this.npc?.id !== npc.id) {
      this.lines = [];
      this.streaming = [];
      this.pending = false;
      this.log.replaceChildren();
      this.renderTyping();
    }
    this.npc = npc;
    this.portrait.src = `${this.assetsUrl}/characters/previews/${npc.id}.png`;
    this.renderHeader();
    this.say("");
    if (!this.dialog.open) this.dialog.showModal();
    this.input.focus();
    this.quietLog();
    this.perform("talk", { x: npc.x, z: npc.z });
  }

  /** The script switch changed: redraws names and words. */
  setScript(script: ScriptKey): void {
    this.script = script;
    if (!this.npc) return;
    this.renderHeader();
    this.log.replaceChildren(...this.lines.map((line) => this.lineItem(line)));
    this.renderTyping();
  }

  /** The NPC's name in a language (or the conversation's), in the chosen script. */
  nameOf(npc: Npc, code: LanguageCode = this.language): { text: string; lang: string } {
    const name = npc.names[code] ?? npc.names.pi ?? npc.id;
    return shown(name, npc.names[code] ? code : "pi", this.script);
  }

  /** Handles the map channel's conversation messages; false for anything else. */
  receive(msg: Record<string, unknown>): boolean {
    switch (msg.type) {
      case "conversation":
        if (this.showing(msg)) this.loaded(msg);
        return true;
      case "said":
        if (this.showing(msg)) {
          this.add(parseLine(msg.utterance));
          this.started(); // from now on, waiting for the answer
        }
        return true;
      case "npc_started":
        if (this.showing(msg)) this.started();
        return true;
      case "npc_token":
        if (this.showing(msg)) this.streamed(parseToken(msg.token));
        return true;
      case "npc_cleared":
        if (this.showing(msg)) {
          this.streaming = [];
          this.renderTyping();
        }
        return true;
      case "npc_reply":
        this.replied(msg);
        return true;
      case "npc_busy":
        if (this.showing(msg)) this.say(`Wait for ${this.plainName()} to answer.`);
        return true;
      case "not_said":
        if (this.showing(msg)) this.say(msg.reason === "language" ? "Choose a language to speak in." : `Write something to say, up to ${MAX_MESSAGE} characters.`);
        return true;
      case "out_of_reach":
        if (this.dialog.open && this.npc && msg.x === this.npc.x && msg.z === this.npc.z) {
          this.say(`You're too far from ${this.plainName()}. Walk closer to talk.`);
          return true;
        }
        return false;
    }
    return false;
  }

  /**
   * Something that happened while talking (a quest step: "Nandā takes Kāḷī
   * the goat."), as a line of the log with its things' pictures; read out,
   * as the log is.
   */
  note(sentences: readonly string[], pictures: readonly string[]): void {
    if (sentences.length === 0) return;
    const line = el("p", "pl-talk__line pl-talk__line--note");
    for (const src of pictures) {
      const img = el("img", "pl-talk__thing");
      img.src = `${this.assetsUrl}/${src}`;
      img.alt = "";
      img.width = img.height = 32;
      line.append(img);
    }
    const words = el("em");
    words.textContent = sentences.join(" ");
    line.append(words);
    this.log.append(line);
    this.log.scrollTop = this.log.scrollHeight;
  }

  private showing(msg: Record<string, unknown>): boolean {
    return this.dialog.open && this.npc?.id === msg.npc;
  }

  private loaded(msg: Record<string, unknown>): void {
    this.quietLog();
    this.lines = Array.isArray(msg.lines) ? msg.lines.flatMap((l) => parseLine(l) ?? []) : [];
    this.log.replaceChildren(...this.lines.map((line) => this.lineItem(line)));
    this.pending = msg.pending === true;
    if (this.pending) this.started();
    this.log.scrollTop = this.log.scrollHeight;
  }

  private started(): void {
    this.pending = true;
    this.streaming = [];
    this.renderTyping();
    this.say(`${this.plainName()} is thinking…`);
  }

  private streamed(token: Token | null): void {
    if (!token) return;
    this.streaming.push(token);
    this.renderTyping();
  }

  private replied(msg: Record<string, unknown>): void {
    const line = parseLine(msg.utterance);
    if (!line || typeof msg.npc !== "string") return;
    this.onReply(msg.npc, line);
    if (!this.showing(msg)) return;
    this.pending = false;
    this.streaming = [];
    this.renderTyping();
    const heard = msg.heard as { id?: unknown; tokens?: unknown } | undefined;
    if (heard && typeof heard.id === "number" && Array.isArray(heard.tokens)) {
      const tokens = heard.tokens.flatMap((t) => parseToken(t) ?? []);
      this.lines = this.lines.map((l) => (l.id === heard.id ? { ...l, tokens } : l));
    }
    this.add(line);
    this.say(msg.status === "tired" ? `${this.plainName()} is tired. Come back tomorrow.` : "");
    if (this.speaking && !this.ears?.listening) this.speak(line);
  }

  /** Says an NPC line aloud (if anything can speak its language). */
  private speak(line: Line, { slow = false } = {}): void {
    if (!this.voice || !this.npc || line.text === "" || !this.voice.canSpeak(line.language)) return;
    this.dialog.dataset.spoken = String(line.id ?? "");
    void this.voice.speak(line.text, line.language, this.npc.voice, { slow });
  }

  private replay(button: HTMLButtonElement): void {
    const line = this.lines.find((l) => String(l.id) === button.dataset.line);
    if (line) this.speak(line, { slow: true });
  }

  private setSpeaking(on: boolean): void {
    this.speaking = on;
    this.write(VOICE_KEY, on ? "on" : "off");
    if (!on) this.voice?.stop();
    this.renderVoiceSwitch();
  }

  private renderVoiceSwitch(): void {
    this.voiceSwitch.setAttribute("aria-pressed", String(this.speaking));
    this.voiceSwitch.title = this.speaking ? "Voices on" : "Voices off";
    this.voiceSwitch.replaceChildren(icon(this.speaking ? "voice" : "voice-off"));
  }

  /** The microphone: press to listen, press again to have it heard. */
  private async toggleListening(): Promise<void> {
    if (!this.ears || !this.npc || this.hearing) return;
    if (!this.ears.listening) {
      this.voice?.stop();
      try {
        await this.ears.start(() => void this.toggleListening());
      } catch (error) {
        return this.say(hearingTrouble((error as Error).message));
      }
      this.renderMic(true);
      return this.say("Listening… Press the microphone again when you've finished.");
    }
    this.hearing = true;
    this.renderMic(false);
    this.say("Hearing what you said…");
    try {
      const heard = await this.ears.hear(this.language, this.npc.id);
      this.input.value = written(heard.canonical, this.language, this.script).text;
      this.input.focus();
      if (this.sendNow.checked) {
        this.say("");
        this.send();
      } else this.say("Heard. Check it, then Say.");
    } catch (error) {
      this.say(hearingTrouble((error as Error).message));
    } finally {
      this.hearing = false;
    }
  }

  private renderMic(listening: boolean): void {
    this.mic.setAttribute("aria-pressed", String(listening));
    this.mic.setAttribute("aria-label", listening ? "Stop, and have it heard" : "Speak");
    this.mic.replaceChildren(icon(listening ? "stop" : "mic"));
  }

  private add(line: Line | null): void {
    if (!line || this.lines.some((l) => l.id !== null && l.id === line.id)) return;
    this.lines.push(line);
    this.log.append(this.lineItem(line));
    this.log.scrollTop = this.log.scrollHeight;
  }

  private send(): void {
    if (!this.npc) return;
    const text = this.input.value.trim();
    if (text === "") return this.say("Write something to say first.");
    if (this.pending) return this.say(`Wait for ${this.plainName()} to answer.`);
    this.voice?.stop();
    this.perform("say", { x: this.npc.x, z: this.npc.z, language: this.language, text });
    this.input.value = "";
  }

  private chooseLanguage(code: LanguageCode): void {
    this.language = chooseLanguage(code, this.era);
    try {
      this.storage?.setItem(languageStorageKey(this.era), this.language);
    } catch {
      // Storage refused (private browsing): it still applies to this page.
    }
    this.renderHeader();
  }

  private renderHeader(): void {
    if (!this.npc) return;
    const name = this.nameOf(this.npc);
    this.title.textContent = name.text;
    this.title.lang = name.lang;
    for (const radio of this.languages.querySelectorAll<HTMLInputElement>("input")) radio.checked = radio.value === this.language;
    this.inputLabel.textContent = `Your reply, in ${LANGUAGE_NAMES[this.language]}`;
    this.input.lang = this.language === "hi" || this.script === "deva" ? `${this.language}-Deva` : `${this.language}-Latn`;
  }

  /** One line of the log: who, what (NPC words as gloss buttons), and what they did. */
  private lineItem(line: Line): HTMLParagraphElement {
    const li = el("p", `pl-talk__line pl-talk__line--${line.speaker}`);
    const who = el("span", "pl-talk__who");
    if (line.speaker === "npc" && this.npc) {
      const name = this.nameOf(this.npc, line.language);
      who.textContent = name.text;
      who.lang = name.lang;
    } else who.textContent = "You";
    const said = el("span", "pl-talk__said");
    if (line.speaker === "npc" && line.tokens.length > 0) this.fillWords(said, line.tokens, line.language);
    else {
      said.textContent = line.text;
      said.lang = /[\u0900-\u097F]/u.test(line.text) ? `${line.language}-Deva` : `${line.language}-Latn`;
    }
    li.append(who, ": ", said);
    if (line.gesture) {
      const gesture = el("em", "pl-talk__gesture");
      gesture.textContent = line.gesture;
      li.append(" ", gesture);
    }
    if (line.speaker === "npc" && line.id !== null && this.voice?.canSpeak(line.language)) {
      const again = el("button", "pl-icon-button pl-talk__replay");
      again.type = "button";
      again.dataset.line = String(line.id);
      again.setAttribute("aria-label", "Hear it again, slowly");
      again.title = "Hear it again, slowly";
      again.append(icon("replay"));
      li.append(" ", again);
    }
    return li;
  }

  private fillWords(into: HTMLElement, tokens: readonly Token[], code: LanguageCode): void {
    const lang = shown("", code, this.script).lang;
    into.lang = lang;
    const spaces = spaced(tokens.map((t) => t.text));
    tokens.forEach((token, i) => {
      if (spaces[i]) into.append(" ");
      const text = shown(token.text, code, this.script).text;
      if (!isWord(token.text) || !token.gloss) {
        into.append(text);
        return;
      }
      const word = el("button", "pl-word");
      word.type = "button";
      word.textContent = text;
      word.setAttribute("aria-haspopup", "dialog");
      word.setAttribute("aria-expanded", "false");
      word.setAttribute("aria-controls", "pl-gloss");
      word.dataset.lemma = token.lemma ?? "";
      word.dataset.gloss = token.gloss;
      word.dataset.grammar = token.grammar ?? "";
      word.dataset.code = code;
      into.append(word);
    });
  }

  /** While a reply is coming: the NPC's name and its words so far, or dots until the first word. */
  private renderTyping(): void {
    this.typing.hidden = !this.pending;
    this.typing.replaceChildren();
    if (!this.pending || !this.npc) return;
    const who = el("span", "pl-talk__who");
    const name = this.nameOf(this.npc);
    who.textContent = name.text;
    who.lang = name.lang;
    if (this.streaming.length === 0) {
      const dots = el("span", "pl-talk__thinking");
      dots.dataset.testid = "thinking";
      dots.append(el("span"), el("span"), el("span"));
      this.typing.append(who, " ", dots);
      return;
    }
    const said = el("span", "pl-talk__said");
    const spaces = spaced(this.streaming.map((t) => t.text));
    said.lang = name.lang;
    said.textContent = this.streaming.map((t, i) => `${spaces[i] ? " " : ""}${shown(t.text, this.language, this.script).text}`).join("");
    this.typing.append(who, " ", said, el("span", "pl-talk__cursor"));
  }

  private showGloss(word: HTMLButtonElement): void {
    if (this.glossFor === word && this.gloss.matches(":popover-open")) return this.gloss.hidePopover();
    const code = word.dataset.code as LanguageCode;
    const heading = el("p", "pl-gloss__word");
    heading.id = "pl-gloss-word";
    heading.textContent = word.textContent;
    heading.lang = word.closest<HTMLElement>("[lang]")?.lang ?? "";
    const list = el("dl", "pl-gloss__facts");
    const fact = (term: string, value: string, lang?: string) => {
      if (!value) return;
      const dt = el("dt");
      dt.textContent = term;
      const dd = el("dd");
      dd.textContent = value;
      if (lang) dd.lang = lang;
      list.append(dt, dd);
    };
    if (word.dataset.lemma) {
      const lemma = shown(word.dataset.lemma, code, this.script);
      fact("Dictionary form", lemma.text, lemma.lang);
    }
    fact("Meaning", word.dataset.gloss ?? "");
    fact("Grammar", word.dataset.grammar ?? "");
    this.gloss.replaceChildren(heading, list);

    if (this.glossFor !== word && word.dataset.lemma) this.perform("glossed", { language: code, lemma: word.dataset.lemma }); // the learner model
    this.glossFor?.setAttribute("aria-expanded", "false");
    this.glossFor = word;
    word.setAttribute("aria-expanded", "true");
    if (!this.gloss.matches(":popover-open")) this.gloss.showPopover();
    const at = word.getBoundingClientRect();
    const box = this.gloss.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - box.width - 8, at.left + at.width / 2 - box.width / 2));
    const above = at.top - box.height - 8;
    this.gloss.style.left = `${left}px`;
    this.gloss.style.top = `${above >= 8 ? above : at.bottom + 8}px`;
    this.gloss.focus();
  }

  /** What the status region says ("" clears it). */
  private say(text: string): void {
    this.status.textContent = text;
  }

  /** The NPC's name for English sentences: in Latin letters, which every screen reader voice can read. */
  private plainName(): string {
    if (!this.npc) return "";
    const code = this.npc.names[this.language] ? this.language : "pi";
    return shown(this.npc.names[code] ?? this.npc.id, code, "latn").text;
  }

  /** Opening a conversation or loading its lines shouldn't read them all out. */
  private quietLog(): void {
    this.log.setAttribute("aria-live", "off");
    window.setTimeout(() => this.log.removeAttribute("aria-live"), QUIET_MS);
  }

  private closed(): void {
    if (this.gloss.matches(":popover-open")) this.gloss.hidePopover();
    this.voice?.stop();
    if (this.ears?.listening) this.ears.cancel();
    this.renderMic(false);
    this.onClose();
  }

  private write(key: string, value: string): void {
    try {
      this.storage?.setItem(key, value);
    } catch {
      // Storage refused (private browsing): it still applies to this page.
    }
  }

  private read(key: string): string | null {
    try {
      return this.storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = ""): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  return element;
}

function closeIcon(): SVGSVGElement {
  return icon("close");
}

/** An icon from the page's sprite (pali/shared/_icons), hidden from screen readers: its button carries the words. */
function icon(name: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "pl-icon");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#pl-icon-${name}`);
  svg.append(use);
  return svg;
}

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
