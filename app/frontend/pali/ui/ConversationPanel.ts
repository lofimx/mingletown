import { keepsRecordings, type About } from "../speech/Ears";
import type { MapUsable } from "../../framework/grid/Usables";
import { chooseLanguage, gestureClip, languageStorageKey, parseLine, parseToken, type Line, type Token } from "../core/Conversation";
import type { Item } from "../core/Items";
import { LANGUAGE_NAMES, type LanguageCode } from "../core/Languages";
import type { EraKey, RegionKey } from "../core/MapData";
import { pictureOf, picturesIn, type Named } from "../core/Pictures";
import type { Cards } from "../core/Reading";
import { langOf, langOfTyped, plainName, spaced, written, writtenName, isWord, type Word, type Writing, type Written } from "../core/Writing";
import { hearingTrouble, parseVoice, VOICE_KEY, voiceOn, type NpcVoice, type Said } from "../speech/core/Speaking";
import type { Stage, Studio } from "../render/Studio";
import { drawWritten, runNodes } from "./drawWritten";
import { CardReader } from "./CardReader";
import { PictureWindow } from "./PictureWindow";
import { Giving } from "./Giving";
import { WordGloss } from "./WordGloss";

/** What speaks NPC lines aloud (speech/WorldVoice). */
export interface PanelVoice {
  canSpeak(code: LanguageCode): boolean;
  speak(said: Said, voice: NpcVoice | null, options?: { slow?: boolean; onWait?: (waiting: boolean) => void; onSound?: (sounding: boolean) => void }): Promise<void>;
  stop(): void;
}

/** What hears the learner (speech/Ears). */
export interface PanelEars {
  readonly listening: boolean;
  start(onStop: (why: "finished" | "nothing") => void, onLevel?: (level: number) => void, about?: Partial<About>): Promise<void>;
  /** Has the microphone ready; lets go of it. */
  warm(): Promise<void>;
  release(): void;
  hear(code: LanguageCode, npc: string): Promise<{ canonical: string }>;
  cancel(): void;
}

/** Someone to talk to: the map's npc usable, with its persona and names (Pali::Usables). */
export interface Npc {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  /** Their name in each language they speak (canonical text), and a Japanese one's reading (ja-Hira). */
  readonly names: Readonly<Record<string, string>>;
  /** How they sound (Pali::Persona#voice). */
  readonly voice: NpcVoice | null;
}

/** An npc usable from the map's usables, or null if it isn't one. */
export function npcOf(json: unknown): Npc | null {
  if (typeof json !== "object" || json === null) return null;
  const u = json as Partial<MapUsable> & Record<string, unknown>;
  if (u.kind !== "npc" || typeof u.npc !== "string" || !Number.isInteger(u.x) || !Number.isInteger(u.z)) return null;
  const names: Record<string, string> = {};
  if (typeof u.names === "object" && u.names !== null) {
    for (const [code, name] of Object.entries(u.names)) if (typeof name === "string") names[code] = name;
  }
  return { id: u.npc, x: u.x as number, z: u.z as number, names, voice: parseVoice(u.voice) };
}

/** Someone's name in a language they speak, or in Pali, which everyone does; and which of the two. */
export function nameIn(npc: Npc, code: LanguageCode): { name: Word; code: LanguageCode } {
  const own = npc.names[code];
  if (own === undefined) return { name: { text: npc.names.pi ?? npc.id }, code: "pi" };
  return { name: { text: own, reading: code === "ja" ? (npc.names["ja-Hira"] ?? null) : null }, code };
}

/** Where a conversation is, and the languages spoken there (Pali::Region), first the one chosen unless the player picks the other. */
export interface Setting {
  readonly era: EraKey;
  readonly region: RegionKey;
  readonly languages: readonly LanguageCode[];
}

const MAX_MESSAGE = 300; // Pali::TalkConfig max_message
/** Whether what push-to-talk hears is said at once ("now") or put in the box to check (anything else), per browser. */
const SEND_KEY = "pali.voice.send";
/** How you last answered: speaking or typing, per browser. */
const ENTRY_KEY = "pali.entry";
const QUIET_MS = 1000;
/** A voice quicker than this isn't worth saying it's coming. */
const WAIT_MS = 400;

/**
 * Talking with an NPC (plans/2026-12-24-pali-first-pass.md, phase 5): a
 * native modal dialog, in front of the world: on the left (above, on a
 * phone) the person themselves, live (render/Studio), or their portrait; on
 * the right the chat. When they say something there's a picture of, it's
 * shown beneath them (PictureWindow); so is a word looked up. Its header names the
 * NPC in the chosen language and script, with the two languages spoken here as a
 * radio group (remembered per browser per era, and per country). The conversation is a
 * role=log of finished lines; a reply streams in word by word below it (not
 * live: the finished line is read once), with "… is speaking" in the
 * dialog's own status region (the page's announcer is inert behind a modal).
 * Every NPC word is a button opening its gloss (WordGloss). Escape closes the gloss, then the dialog,
 * and focus goes back to the world.
 *
 * Someone with a card to read (a reading quest) has a book button beside
 * them. While their card is up (CardReader), what's spoken or typed is a
 * try at reading it, not something said to them.
 *
 * Voice (phase 7), never required: NPC replies are spoken as they finish
 * (a switch in the header turns voices off, remembered per browser), and
 * each NPC line can be heard again, slowly. A large microphone comes first:
 * press it, speak, and it stops by itself when you do (or press it again).
 * What was heard is said straight away, or, with "Review Before Sending"
 * checked (under the text box, off by default, remembered per browser),
 * goes into the text box, in their script, for them to check and Say.
 * The keyboard button shows the text box in the microphone's place, whose
 * small button brings the large one back; which of the two is remembered per
 * browser. Typing always works, and is all there is where nothing listens.
 */
export class ConversationPanel {
  private readonly dialog: HTMLDialogElement;
  private readonly person: HTMLDivElement;
  private readonly chat: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly picture: PictureWindow;
  private readonly card: CardReader;
  private readonly book: HTMLButtonElement;
  private cards: Cards = {};
  /** Who may be talked about here, and what quests are after. */
  private people: readonly Named[] = [];
  private wanted: readonly string[] = [];
  private stage: Stage | null = null;
  private readonly portrait: HTMLImageElement;
  private readonly title: HTMLElement;
  private readonly languages: HTMLFieldSetElement;
  private readonly log: HTMLDivElement;
  private readonly typing: HTMLParagraphElement;
  private readonly status: HTMLParagraphElement;
  private readonly form: HTMLFormElement;
  private readonly input: HTMLInputElement;
  private readonly inputLabel: HTMLLabelElement;
  private readonly gloss: WordGloss;
  private readonly voiceSwitch: HTMLButtonElement;
  private readonly mic: HTMLButtonElement;
  private readonly voiceEntry: HTMLDivElement;
  private readonly giving: Giving;
  private entry: "voice" | "text";
  private readonly review: HTMLInputElement;
  private speaking: boolean;
  private hearing = false;
  private npc: Npc | null = null;
  private lines: Line[] = [];
  private streaming: Token[] = [];
  private pending = false;
  /** The line whose voice is being made, once that has taken a moment. */
  private awaiting: number | null = null;
  private spoken = 0;
  private language: LanguageCode;
  /** A reply's words, then the reply (npc_reply), go here too: the world turns the NPC and plays its gesture. */
  onReply: (npc: string, line: Line) => void = () => {};
  onClose: () => void = () => {};

  constructor(
    host: HTMLElement,
    private readonly setting: Setting,
    private readonly assetsUrl: string,
    private writing: Writing,
    private readonly perform: (action: string, data: Record<string, unknown>) => void,
    private readonly voice: PanelVoice | null = null,
    private readonly ears: PanelEars | null = null,
    private readonly storage: Storage | null = safeStorage(),
  ) {
    this.language = chooseLanguage(this.read(this.languageKey), setting.languages);
    this.speaking = voiceOn(this.read(VOICE_KEY));

    this.dialog = el("dialog", "pl-talk");
    this.dialog.setAttribute("aria-labelledby", "pl-talk-title");
    this.dialog.dataset.testid = "conversation";
    this.dialog.addEventListener("close", () => this.closed());

    this.person = el("div", "pl-talk__person");
    this.portrait = el("img", "pl-talk__portrait");
    this.portrait.alt = "";
    this.portrait.width = this.portrait.height = 160;
    this.canvas = el("canvas", "pl-talk__stage");
    this.canvas.setAttribute("aria-hidden", "true");
    const figure = el("div", "pl-talk__figure");
    figure.append(this.portrait, this.canvas);
    this.picture = new PictureWindow(assetsUrl, () => this.writing, (word, code) => this.sayWord(word, code));
    this.card = new CardReader(assetsUrl, () => this.writing, (card) => this.sayWord(card.text, card.language), (picture) => this.npc && this.perform("choose_card", { x: this.npc.x, z: this.npc.z, picture }));
    this.book = iconButton("Read a card", "book", "pl-talk__book", () => this.holdCard(this.card.reading === null));
    this.book.hidden = true;
    figure.append(this.book);
    this.person.append(figure, this.picture.element, this.card.element);
    this.chat = el("div", "pl-talk__chat");
    const header = el("header", "pl-talk__header");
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
    header.append(this.title, this.voiceSwitch, close);

    this.languages = el("fieldset", "pl-talk__languages");
    this.languages.hidden = setting.languages.length < 2; // nothing to choose
    const legend = el("legend", "mt-sr-only");
    legend.textContent = "Speak in";
    this.languages.append(legend);
    for (const code of setting.languages) {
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
    this.mic = iconButton("Speak", "mic", "pl-talk__mic", () => void this.toggleListening());
    this.mic.title = "Speak: press, and say your line";
    this.mic.setAttribute("aria-pressed", "false");
    this.voiceEntry = el("div", "pl-talk__speak");
    this.voiceEntry.append(this.mic, iconButton("Type instead", "keyboard", "pl-talk__swap", () => this.enterBy("text", true)));
    if (keepsRecordings()) {
      const kept = el("p", "pl-talk__kept");
      kept.textContent = "What you say is recorded, to help us hear you better (Settings).";
      this.voiceEntry.append(kept);
    }
    const useMic = iconButton("Speak instead", "mic", "pl-talk__swap", () => this.enterBy("voice", true));
    useMic.hidden = ears === null;
    this.entry = ears === null || this.read(ENTRY_KEY) === "text" ? "text" : "voice";
    // Spoken lines are said at once (the default), or go into the box to review (checked).
    const option = el("label", "pl-talk__option");
    this.review = el("input");
    this.review.type = "checkbox";
    this.review.checked = this.read(SEND_KEY) === "check";
    this.review.addEventListener("change", () => this.write(SEND_KEY, this.review.checked ? "check" : "now"));
    option.append(this.review, " Review Before Sending");
    option.hidden = ears === null;
    this.form.append(this.inputLabel, this.input, useMic, say, option);
    this.form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.send();
    });

    this.gloss = new WordGloss("pl-gloss", () => this.writing, (language, lemma) => {
      this.perform("glossed", { language, lemma });
      this.picture.show([pictureOf(lemma, language) ?? []].flat(), language);
    });

    this.giving = new Giving(assetsUrl, (item) => this.give(item));
    this.giving.element.addEventListener("click", () => (this.log.scrollTop = this.log.scrollHeight)); // its list takes some of the log's room

    // The AI notice is in Account settings (the Pali section).
    this.chat.append(header, this.languages, this.log, this.typing, this.status, this.giving.element, this.voiceEntry, this.form);
    this.dialog.append(this.person, this.chat, this.gloss.element);
    host.append(this.dialog);
    this.renderEntry();
  }

  get isOpen(): boolean {
    return this.dialog.open;
  }

  /** From now on, people are shown live, and so are pictures: +actor+ (your character's model) acts out verbs. */
  live(studio: Studio, actor: string): void {
    this.stage = studio.stage(this.canvas);
    this.picture.live(studio, actor);
  }

  /** Who may be talked about here. */
  knows(people: readonly Named[]): void {
    this.people = people;
  }

  /** The cards to read on this map now: the one being read may be done, and the next one up. */
  holds(cards: Cards): void {
    this.cards = cards;
    if (!this.dialog.open) return;
    const reading = this.card.reading;
    const next = this.npc ? cards[this.npc.id] : undefined;
    if (reading) this.holdCard(next?.quest === reading.quest);
    this.renderBook();
  }

  /** Holds up the card of whoever you're talking to (+up+), or puts it away. */
  private holdCard(up: boolean): void {
    const card = (up && this.npc && this.cards[this.npc.id]) || null;
    if (!this.card.show(card)) return;
    if (card) this.picture.hide();
    if (this.ears?.listening) this.stopListening();
    this.say(card ? "Read the card aloud, or type it." : "");
    this.input.value = "";
    this.renderBook();
    this.renderEntry();
    this.renderHeader();
    if (this.dialog.open) this.focusEntry();
  }

  private renderBook(): void {
    this.book.hidden = !this.npc || (!this.cards[this.npc.id] && !this.card.reading);
    this.book.setAttribute("aria-pressed", String(this.card.reading !== null));
  }

  /** A try at the card was heard by the server: on to its pictures, or again (hearing it first). */
  private cardRead(read: boolean): void {
    const card = this.card.reading;
    if (!card) return;
    const words = this.card.tried(read);
    this.renderEntry();
    if (!this.card.awaitsReading) this.card.focusChoices();
    else if (this.speaking) this.sayWord(card.text, card.language);
    this.say(words);
  }

  /** What quests are after now (item keys): pictured before anything else. */
  wants(items: readonly string[]): void {
    this.wanted = items;
  }

  /** What you could hand over here (in the dream realm). */
  carries(items: readonly Item[]): void {
    this.giving.offer(items);
  }

  /** Opens the conversation with +npc+ and asks the server for what was said before. */
  open(npc: Npc): void {
    if (this.npc?.id !== npc.id) {
      this.lines = [];
      this.streaming = [];
      this.pending = false;
      this.log.replaceChildren();
      this.renderTyping();
      this.picture.hide();
    }
    this.card.show(null);
    this.npc = npc;
    this.renderBook();
    this.renderEntry();
    this.portrait.src = `${this.assetsUrl}/characters/previews/${npc.id}.png`;
    this.renderHeader();
    this.say("");
    if (!this.dialog.open) this.dialog.showModal();
    this.showPerson(npc);
    this.focusEntry();
    if (this.entry === "voice") void this.ears?.warm();
    this.quietLog();
    this.perform("talk", { x: npc.x, z: npc.z });
  }

  /** The person themselves, over their portrait (which stays if they can't be drawn). */
  private showPerson(npc: Npc): void {
    this.person.dataset.live = "false";
    void this.stage?.put(`characters/npc/${npc.id}`).then((there) => {
      if (there && this.npc?.id === npc.id) this.person.dataset.live = "true";
    });
  }

  /** Speaking or typing: chosen by you, it's remembered. */
  private enterBy(entry: "voice" | "text", chosen: boolean): void {
    if (this.ears?.listening) this.stopListening();
    this.entry = entry;
    if (chosen) this.write(ENTRY_KEY, entry);
    this.renderEntry();
    this.focusEntry();
  }

  private renderEntry(): void {
    const choosing = this.card.reading !== null && !this.card.awaitsReading;
    this.giving.away(this.card.reading !== null);
    this.voiceEntry.hidden = choosing || this.entry !== "voice";
    this.form.hidden = choosing || this.entry !== "text";
  }

  private focusEntry(): void {
    (this.entry === "voice" ? this.mic : this.input).focus();
  }

  private get languageKey(): string {
    return languageStorageKey(this.setting.era, this.setting.region);
  }

  /** The script switch changed, or how much Japanese they read: redraws names and words. */
  setWriting(writing: Writing): void {
    this.writing = writing;
    if (!this.npc) return;
    this.renderHeader();
    this.picture.redraw();
    this.log.replaceChildren(...this.lines.map((line) => this.lineItem(line)));
    this.renderTyping();
  }

  /** The NPC's name in a language (or the conversation's), in the chosen script. */
  nameOf(npc: Npc, code: LanguageCode = this.language): Written {
    const named = nameIn(npc, code);
    return writtenName(named.name, named.code, this.writing);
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
      case "card_read":
        if (this.showing(msg) && msg.step === this.card.reading?.step) this.cardRead(msg.read === true);
        return true;
      case "card_wrong":
        if (this.showing(msg) && msg.step === this.card.reading?.step) {
          this.card.wrong(String(msg.picture));
          this.say("Not that one. Try another!");
        }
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
    const last = this.lines.filter((l) => l.speaker === "npc").at(-1);
    if (last) this.showPictures(last);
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
    const clip = gestureClip(line.gesture);
    if (clip) this.stage?.gesture(clip);
    this.pending = false;
    this.streaming = [];
    this.renderTyping();
    const heard = msg.heard as { id?: unknown; tokens?: unknown } | undefined;
    if (heard && typeof heard.id === "number" && Array.isArray(heard.tokens)) {
      const tokens = heard.tokens.flatMap((t) => parseToken(t) ?? []);
      this.lines = this.lines.map((l) => (l.id === heard.id ? { ...l, tokens } : l));
    }
    this.add(line);
    this.showPictures(line);
    this.say(msg.status === "tired" ? `${this.plainName()} is tired. Come back tomorrow.` : "");
    if (this.speaking && !this.ears?.listening) this.speak(line);
  }

  private showPictures(line: Line): void {
    if (this.card.reading) return;
    const others = this.people.filter((p) => p.id !== this.npc?.id);
    this.picture.show(picturesIn(line.tokens, line.language, others, this.wanted), line.language);
  }

  /** Says a picture's word, in the voice of whoever you're talking to. */
  private sayWord(word: string, code: LanguageCode): void {
    if (!this.voice?.canSpeak(code) || !this.npc || this.ears?.listening) return;
    this.spoken += 1; // whatever was being said is over
    this.person.dataset.speaking = "false";
    void this.voice.speak({ text: word, code }, this.npc.voice, { slow: true });
  }

  /** Says an NPC line aloud (if anything can speak its language). */
  private speak(line: Line, { slow = false } = {}): void {
    if (!this.voice || !this.npc || line.text === "" || !this.voice.canSpeak(line.language)) return;
    this.dialog.dataset.spoken = String(line.id ?? "");
    let timer = 0;
    const turn = ++this.spoken; // an older line's end doesn't concern a newer one
    const onWait = (waiting: boolean) => {
      window.clearTimeout(timer);
      if (waiting) timer = window.setTimeout(() => turn === this.spoken && this.awaitVoice(line.id), WAIT_MS);
      else if (turn === this.spoken) this.awaitVoice(null);
    };
    const onSound = (sounding: boolean) => {
      if (turn === this.spoken) this.person.dataset.speaking = String(sounding);
    };
    this.awaitVoice(null);
    onSound(false);
    void this.voice.speak({ text: line.text, code: line.language, tokens: line.tokens }, this.npc.voice, { slow, onWait, onSound });
  }

  /** Shows that line +id+'s voice is on its way (its words are already there), or that none is. */
  private awaitVoice(id: number | null): void {
    const about = `${this.plainName()} is about to speak…`;
    if (id !== null && this.status.textContent === "") this.say(about);
    else if (id === null && this.awaiting !== null && this.status.textContent === about) this.say("");
    this.awaiting = id;
    this.log.querySelector("[data-testid=voice-coming]")?.remove();
    const button = id === null ? null : this.log.querySelector(`.pl-talk__replay[data-line="${id}"]`);
    button?.after(" ", this.dots("voice-coming"));
    if (button && button.closest("p, li") === this.log.lastElementChild) this.log.scrollTop = this.log.scrollHeight;
  }

  private dots(testid: string): HTMLElement {
    const dots = el("span", "pl-talk__thinking");
    dots.dataset.testid = testid;
    dots.append(el("span"), el("span"), el("span"));
    return dots;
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

  /** The microphone: press to listen; it's heard when you stop speaking, or press again. */
  private async toggleListening(): Promise<void> {
    if (!this.ears || !this.npc || this.hearing) return;
    if (!this.ears.listening) {
      if (this.pending && !this.card.reading) return this.say(`Wait for ${this.plainName()} to answer.`);
      this.voice?.stop();
      const card = this.card.reading;
      this.mic.dataset.opening = "true";
      this.say("Wait… the microphone is opening.");
      try {
        await this.ears.start((why) => {
          if (why === "finished") return void this.toggleListening();
          this.stopListening();
          this.say(hearingTrouble(why));
        }, (level) => this.chat.style.setProperty("--level", level.toFixed(2)),
        { source: card ? "card" : "conversation", language: card?.language ?? this.language, npc: this.npc.id, expected: card?.text ?? "" });
      } catch (error) {
        return this.say(hearingTrouble((error as Error).message));
      } finally {
        delete this.mic.dataset.opening;
      }
      this.renderMic(true);
      return this.say("Listening… It stops by itself when you do.");
    }
    this.hearing = true;
    this.renderMic(false);
    this.chat.dataset.hearing = "true";
    this.say("Hearing what you said…");
    try {
      const card = this.card.reading;
      const language = card?.language ?? this.language;
      const heard = await this.ears.hear(language, this.npc.id);
      if (this.card.reading !== card) return this.say(""); // it was put away meanwhile
      if (card) return this.tryCard(heard.canonical, false);
      this.input.value = written({ text: heard.canonical }, language, this.writing).text;
      if (this.review.checked) {
        this.enterBy("text", false);
        this.say("Heard. Check it, then Say.");
      } else {
        this.say("");
        this.send();
      }
    } catch (error) {
      this.say(hearingTrouble((error as Error).message));
    } finally {
      this.hearing = false;
      delete this.chat.dataset.hearing;
    }
  }

  /** Stops listening, and forgets what was said. */
  private stopListening(): void {
    this.ears?.cancel();
    this.renderMic(false);
    this.say("");
  }

  private renderMic(listening: boolean): void {
    this.chat.dataset.listening = String(listening);
    this.chat.style.removeProperty("--level");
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
    if (this.card.reading) return this.tryCard(text, true);
    if (this.pending) return this.say(`Wait for ${this.plainName()} to answer.`);
    this.voice?.stop();
    this.perform("say", { x: this.npc.x, z: this.npc.z, language: this.language, text });
    this.input.value = "";
    if (this.entry === "text" && this.ears && this.read(ENTRY_KEY) !== "text") this.enterBy("voice", false); // only here to check what was heard
  }

  /** Holds +item+ out to whoever you're talking to: nobody has to say it, or be heard right. */
  private give(item: Item): void {
    if (!this.npc) return;
    if (this.pending) return this.say(`Wait for ${this.plainName()} to answer.`);
    if (this.ears?.listening) this.stopListening();
    this.voice?.stop();
    this.giving.close();
    this.perform("give", { x: this.npc.x, z: this.npc.z, item: item.key });
    this.focusEntry();
  }

  /** What was read of the card, heard or +typed+: the server says whether it's near enough. */
  private tryCard(text: string, typed: boolean): void {
    if (!this.npc) return;
    this.voice?.stop();
    this.say("");
    this.input.value = "";
    this.perform("read_card", { x: this.npc.x, z: this.npc.z, text, typed });
  }

  private chooseLanguage(code: LanguageCode): void {
    this.language = chooseLanguage(code, this.setting.languages);
    this.write(this.languageKey, this.language);
    this.renderHeader();
  }

  private renderHeader(): void {
    if (!this.npc) return;
    drawWritten(this.title, this.nameOf(this.npc));
    for (const radio of this.languages.querySelectorAll<HTMLInputElement>("input")) radio.checked = radio.value === this.language;
    const card = this.card.reading, language = card?.language ?? this.language;
    this.inputLabel.textContent = card ? `Type the card, in ${LANGUAGE_NAMES[language]}` : `Your reply, in ${LANGUAGE_NAMES[language]}`;
    this.input.lang = language === "hi" ? "hi-Deva" : langOf(language, this.writing);
  }

  /** One line of the log: who, what (NPC words as gloss buttons), and what they did. */
  private lineItem(line: Line): HTMLParagraphElement {
    const li = el("p", `pl-talk__line pl-talk__line--${line.speaker}`);
    const who = el("span", "pl-talk__who");
    if (line.speaker === "npc" && this.npc) {
      drawWritten(who, this.nameOf(this.npc, line.language));
    } else who.textContent = "You";
    const said = el("span", "pl-talk__said");
    if (line.speaker === "npc" && line.tokens.length > 0) this.fillWords(said, line.tokens, line.language);
    else {
      said.textContent = line.text;
      said.lang = langOfTyped(line.text, line.language, this.writing);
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
    into.lang = langOf(code, this.writing);
    const spaces = spaced(tokens.map((t) => t.text), code, this.writing);
    tokens.forEach((token, i) => {
      if (spaces[i]) into.append(" ");
      if (isWord(token.text) && token.gloss) into.append(this.gloss.button(token, code));
      else into.append(...runNodes(written(token, code, this.writing).runs));
    });
  }

  /** While a reply is coming: the NPC's name and its words so far, or dots until the first word. */
  private renderTyping(): void {
    this.typing.hidden = !this.pending;
    this.typing.replaceChildren();
    if (!this.pending || !this.npc) return;
    const who = el("span", "pl-talk__who");
    drawWritten(who, this.nameOf(this.npc));
    if (this.streaming.length === 0) {
      this.typing.append(who, " ", this.dots("thinking"));
      return;
    }
    const said = el("span", "pl-talk__said");
    const spaces = spaced(this.streaming.map((t) => t.text), this.language, this.writing);
    said.lang = langOf(this.language, this.writing);
    this.streaming.forEach((t, i) => said.append(spaces[i] ? " " : "", ...runNodes(written(t, this.language, this.writing).runs)));
    this.typing.append(who, " ", said, el("span", "pl-talk__cursor"));
  }

  /** What the status region says ("" clears it). */
  private say(text: string): void {
    this.status.textContent = text;
  }

  /** The NPC's name for English sentences: in Latin letters, which every screen reader voice can read. */
  private plainName(): string {
    if (!this.npc) return "";
    const { name, code } = nameIn(this.npc, this.language);
    return plainName(name, code);
  }

  /** Opening a conversation or loading its lines shouldn't read them all out. */
  private quietLog(): void {
    this.log.setAttribute("aria-live", "off");
    window.setTimeout(() => this.log.removeAttribute("aria-live"), QUIET_MS);
  }

  private closed(): void {
    this.gloss.close();
    this.voice?.stop();
    this.card.show(null);
    this.giving.close();
    this.person.dataset.speaking = "false";
    this.ears?.cancel();
    this.ears?.release();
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

function iconButton(name: string, picture: string, className: string, onClick: () => void): HTMLButtonElement {
  const button = el("button", `pl-icon-button ${className}`);
  button.type = "button";
  button.setAttribute("aria-label", name);
  button.title = name;
  button.append(icon(picture));
  button.addEventListener("click", onClick);
  return button;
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
