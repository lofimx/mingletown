import { Announcer } from "../../framework/ui/Announcer";
import { romaji } from "../core/Japanese";
import { isIndic, type LanguageCode } from "../core/Languages";
import { Script } from "../core/Script";
import { transcribe } from "../speech/CloudAsr";
import { cer } from "../speech/core/Cer";
import { LETTERS, shuffled, summary, validCandidates, type Candidate, type Rating } from "../speech/core/Compare";
import { feedsFor, grouped, resolve, type Choice, type Feed } from "../speech/core/Registry";
import { localeOf } from "../speech/core/Speaking";
import { phonemise } from "../speech/phonemise";
import { Recorder } from "../speech/Recorder";
import type { SpeakRequest, TtsEngine } from "../speech/types";
import { comparisonSet, recognisers, SAMPLES, type CloudModels, type LabConfig } from "./config";
import { ttsEngines } from "./engines";
import { japaneseLine } from "./japaneseLine";

const FEED_LABELS: Record<Feed, string> = { phonemes: "Our phonemes (IPA)", devanagari: "Devanagari text", latin: "Latin text", text: "The text" };
const keepKey = (language: string) => `pl.speech.tts.${language}`;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

interface Clip {
  id: number;
  language: LanguageCode;
  accent: string | null;
  transcript: string;
  devanagari: string;
  speaker: string;
  fluency: string;
  seconds: number;
}

/**
 * The speech lab page: the text in each form, speaking it with any engine,
 * blind comparisons, recognisers on a recorded clip, and the eval-set clips.
 */
export class SpeechLab {
  private engines: TtsEngine[] = [];
  private models: CloudModels = { tts: [], stt: [] };
  private readonly announcer = new Announcer(document.body);
  private readonly recorder = new Recorder();
  private recording: { wav: Blob; seconds: number } | null = null;
  private downloadUrl: string | null = null;
  private comparison: { candidates: Candidate[]; audio: (Blob | null)[] } | null = null;
  private readonly csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? "";

  constructor(private readonly root: HTMLElement, private readonly config: LabConfig) {}

  async start(): Promise<void> {
    this.engines = ttsEngines(this.config, this.models, this.csrf);
    this.wire();
    this.updateForms();
    await this.fillEngines();
    void this.loadRatings();
    void this.loadClips();
    await this.loadModels();
  }

  // ---- the text -------------------------------------------------------------------------

  private get language(): LanguageCode {
    return (this.root.querySelector<HTMLInputElement>('input[name="pl-lab-language"]:checked')?.value ?? "pi") as LanguageCode;
  }

  /** The accent of French chosen for a recording (and the device voices preferred). */
  private get accent(): string {
    return this.root.querySelector<HTMLInputElement>('input[name="pl-lab-accent"]:checked')?.value ?? "fr-CA";
  }

  /** The line in every form but phonemes. */
  private forms(): Omit<SpeakRequest, "feed" | "voice" | "speed" | "phonemes"> & { tokens: ReturnType<typeof japaneseLine> } {
    const language = this.language;
    const typed = $<HTMLTextAreaElement>("pl-lab-line").value;
    const tokens = language === "ja" ? japaneseLine(typed) : [];
    const text = language === "ja" ? tokens.map((t) => t.text).join("") : Script.normalise(typed, language);
    return {
      language, text, tokens,
      locale: localeOf(language, this.accent),
      latin: language === "ja" ? tokens.map((t) => (t.reading ? romaji(t.reading, t.grammar) : t.text)).join(" ") : text,
      devanagari: isIndic(language) ? Script.toDevanagari(text, language) : "",
    };
  }

  private phonemes(): Promise<string> {
    const { text, tokens, language } = this.forms();
    return phonemise({ text, code: language, tokens }, { stress: $<HTMLInputElement>("pl-lab-stress").checked });
  }

  private updateForms(): void {
    const f = this.forms();
    $("pl-lab-latin").textContent = f.latin;
    $("pl-lab-devanagari").textContent = f.devanagari;
    for (const el of this.root.querySelectorAll<HTMLElement>("[data-lab-for]")) el.hidden = !el.dataset.labFor!.split(" ").includes(f.language);
    this.phonemes().catch((error) => `(${error instanceof Error ? error.message : error})`).then((ipa) => {
      if (this.forms().text === f.text && this.language === f.language) $("pl-lab-ipa").textContent = ipa;
    });
    const expected = $<HTMLInputElement>("pl-lab-expected");
    if (!expected.dataset.edited) expected.value = f.text;
  }

  /** Another language: its sample line, unless the line was written by hand. */
  private changeLine(): void {
    const line = $<HTMLTextAreaElement>("pl-lab-line");
    if (Object.values(SAMPLES).includes(line.value)) line.value = SAMPLES[this.language];
  }

  // ---- engines --------------------------------------------------------------------------

  private async loadModels(): Promise<void> {
    try {
      const response = await fetch(this.config.urls.models);
      this.models = (await response.json()) as CloudModels;
    } catch (error) {
      this.models = { tts: [], stt: [], error: String(error) };
    }
    if (this.models.error) $("pl-lab-engine-note").textContent = `Cloud models aren't available: ${this.models.error}`;
    this.engines = ttsEngines(this.config, this.models, this.csrf);
    await this.fillEngines();
    this.fillRecognisers();
    this.fillCandidates();
  }

  private engine(id: string): TtsEngine | undefined {
    return this.engines.find((e) => e.info.id === id);
  }

  /** An engine <select>, grouped "In the browser" / "Cloud (OpenRouter)"; missing engines are shown, disabled. */
  private fillEngineSelect(select: HTMLSelectElement, selected: string | undefined, { blank = false } = {}): void {
    select.replaceChildren();
    if (blank) select.append(new Option("None", ""));
    for (const group of grouped(this.engines.map((e) => e.info), this.language)) {
      const optgroup = document.createElement("optgroup");
      optgroup.label = group.where === "browser" ? "In the browser" : "Cloud (OpenRouter)";
      for (const info of group.engines) {
        const why = info.available ? "" : info.where === "cloud" ? " (OpenRouter isn't configured)" : info.feeds.includes("phonemes") ? " (not installed)" : " (not in this browser)";
        const option = new Option(info.label + why, info.id, false, info.id === selected);
        option.disabled = !info.available;
        optgroup.append(option);
      }
      select.append(optgroup);
    }
  }

  private async fillEngines(): Promise<void> {
    const kept = JSON.parse(localStorage.getItem(keepKey(this.language)) ?? "null") as (Choice & { feed?: Feed }) | null;
    const choice = resolve(this.engines.map((e) => e.info), this.language, this.config.defaults.tts, kept);
    this.fillEngineSelect($("pl-lab-engine"), choice?.engine);
    await this.fillVoices($("pl-lab-engine"), $("pl-lab-voice"), $("pl-lab-feed"), choice?.voice, kept?.feed);
  }

  private async fillVoices(engineSelect: HTMLSelectElement, voiceSelect: HTMLSelectElement, feedSelect: HTMLSelectElement, voice?: string, feed?: Feed): Promise<void> {
    const engine = this.engine(engineSelect.value);
    voiceSelect.replaceChildren();
    feedSelect.replaceChildren();
    if (!engine) return;
    for (const f of feedsFor(engine.info, this.language)) feedSelect.append(new Option(FEED_LABELS[f], f, false, f === feed));
    try {
      const voices = engine.info.available ? await engine.voices(this.language) : [];
      for (const v of voices) voiceSelect.append(new Option(v.label, v.id, false, v.id === voice));
      if (voices.length === 0) voiceSelect.append(new Option("Default", ""));
    } catch (error) {
      voiceSelect.append(new Option("Default", ""));
      $("pl-lab-engine-note").textContent = `Couldn't load ${engine.info.label}: ${error}`;
    }
    if (engineSelect.id === "pl-lab-engine") {
      $("pl-lab-engine-note").textContent = `${engine.info.label}. Licence: ${engine.info.licence}.${engine.info.labOnly ? " Lab only: never offered in the world." : ""}`;
    }
  }

  private async request(voice: string, feed: Feed): Promise<SpeakRequest> {
    const { tokens: _, ...forms } = this.forms();
    return { ...forms, phonemes: feed === "phonemes" ? await this.phonemes() : "", voice, feed, speed: Number($<HTMLInputElement>("pl-lab-speed").value) || 1, instructions: $<HTMLInputElement>("pl-lab-instructions").value.trim() || undefined };
  }

  // ---- speak ----------------------------------------------------------------------------

  private async speak(): Promise<void> {
    const engine = this.engine($<HTMLSelectElement>("pl-lab-engine").value);
    const status = $("pl-lab-speak-status");
    if (!engine) return;
    status.textContent = `${engine.info.label}: loading and speaking…`;
    try {
      const speech = await engine.speak(await this.request($<HTMLSelectElement>("pl-lab-voice").value, $<HTMLSelectElement>("pl-lab-feed").value as Feed));
      const notes = [`${(speech.ms / 1000).toFixed(1)} s`, speech.cached ? "from the cache" : "", speech.dropped.length ? `it can't say ${speech.dropped.join(" ")}` : ""].filter(Boolean);
      status.textContent = `${engine.info.label}: spoken (${notes.join("; ")}).`;
      this.play(speech.audio);
    } catch (error) {
      status.textContent = `${engine.info.label} failed: ${error instanceof Error ? error.message : error}`;
      this.announcer.say(status.textContent);
    }
  }

  private play(audio: Blob | null): void {
    const player = $<HTMLAudioElement>("pl-lab-player");
    const download = $<HTMLAnchorElement>("pl-lab-download");
    if (this.downloadUrl) URL.revokeObjectURL(this.downloadUrl);
    this.downloadUrl = null;
    player.hidden = download.hidden = !audio;
    if (!audio) return;
    this.downloadUrl = URL.createObjectURL(audio);
    player.src = download.href = this.downloadUrl;
    download.download = `pali-${this.language}.${audio.type.includes("mpeg") ? "mp3" : audio.type.split("/")[1] || "wav"}`;
    void player.play().catch(() => undefined);
  }

  private keep(): void {
    const choice = { engine: $<HTMLSelectElement>("pl-lab-engine").value, voice: $<HTMLSelectElement>("pl-lab-voice").value, feed: $<HTMLSelectElement>("pl-lab-feed").value };
    localStorage.setItem(keepKey(this.language), JSON.stringify(choice));
    const name = this.config.languages.find((l) => l.code === this.language)?.name ?? this.language;
    $("pl-lab-speak-status").textContent = `This browser will use it for ${name}.`;
    this.announcer.say($("pl-lab-speak-status").textContent!);
  }

  // ---- compare --------------------------------------------------------------------------

  private fillCandidates(): void {
    const list = $("pl-lab-candidates");
    list.replaceChildren();
    LETTERS.forEach((_, i) => {
      const item = document.createElement("li");
      item.className = "pl-lab-grid";
      const field = (kind: string, label: string) => {
        const id = `pl-lab-candidate-${i}-${kind}`;
        const l = document.createElement("label");
        l.htmlFor = id;
        l.textContent = `Voice ${i + 1}: ${label}`;
        const select = document.createElement("select");
        select.id = id;
        item.append(l, select);
        return select;
      };
      const engine = field("engine", "engine");
      const voice = field("voice", "voice");
      const feed = field("feed", "fed");
      this.fillEngineSelect(engine, undefined, { blank: true });
      engine.addEventListener("change", () => void this.fillVoices(engine, voice, feed));
      list.append(item);
    });
  }

  private candidates(): Candidate[] {
    return LETTERS.flatMap((_, i) => {
      const engine = $<HTMLSelectElement>(`pl-lab-candidate-${i}-engine`).value;
      return engine ? [{ engine, voice: $<HTMLSelectElement>(`pl-lab-candidate-${i}-voice`).value, feed: $<HTMLSelectElement>(`pl-lab-candidate-${i}-feed`).value }] : [];
    });
  }

  private async startComparison(): Promise<void> {
    const status = $("pl-lab-compare-status");
    const problem = validCandidates(this.candidates());
    if (problem) {
      status.textContent = problem;
      this.announcer.say(problem);
      return;
    }
    const candidates = shuffled(this.candidates());
    status.textContent = "Making each voice's version…";
    const audio: (Blob | null)[] = [];
    for (const c of candidates) {
      const engine = this.engine(c.engine)!;
      try {
        audio.push((await engine.speak(await this.request(c.voice, c.feed as Feed))).audio);
      } catch (error) {
        status.textContent = `One of the voices failed (${error instanceof Error ? error.message : error}); pick another.`;
        this.announcer.say(status.textContent);
        return;
      }
    }
    this.comparison = { candidates, audio };
    const letters = $("pl-lab-compare-letters");
    letters.replaceChildren(...candidates.map((_, i) => this.letter(i)));
    $("pl-lab-compare").hidden = false;
    status.textContent = `Ready: play ${LETTERS.slice(0, candidates.length).join(", ")} and rate each.`;
    this.announcer.say(status.textContent);
    letters.querySelector("button")?.focus();
  }

  private letter(i: number): HTMLElement {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "pl-lab-choices";
    const legend = document.createElement("legend");
    legend.textContent = `Voice ${LETTERS[i]}`;
    const play = document.createElement("button");
    play.type = "button";
    play.className = "mt-button mt-button--secondary";
    play.textContent = `Play ${LETTERS[i]}`;
    play.addEventListener("click", () => this.playLetter(i));
    fieldset.append(legend, play);
    for (let score = 1; score <= 5; score++) {
      const label = document.createElement("label");
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = `pl-lab-score-${i}`;
      radio.value = String(score);
      label.append(radio, ` ${score}`);
      fieldset.append(label);
    }
    return fieldset;
  }

  private playLetter(i: number): void {
    const audio = this.comparison?.audio[i];
    if (audio) {
      const player = new Audio(URL.createObjectURL(audio));
      player.addEventListener("ended", () => URL.revokeObjectURL(player.src), { once: true });
      void player.play();
    } else if (this.comparison) {
      const c = this.comparison.candidates[i];
      const engine = this.engine(c.engine)!;
      void this.request(c.voice, c.feed as Feed).then((request) => engine.speak(request)); // a device voice speaks itself
    }
  }

  private async saveRatings(): Promise<void> {
    if (!this.comparison) return;
    const status = $("pl-lab-compare-status");
    const scores = this.comparison.candidates.map((_, i) => Number(this.root.querySelector<HTMLInputElement>(`input[name="pl-lab-score-${i}"]:checked`)?.value ?? 0));
    if (scores.some((s) => s === 0)) {
      status.textContent = "Rate every voice first.";
      this.announcer.say(status.textContent);
      return;
    }
    const response = await fetch(this.config.urls.ratings, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": this.csrf },
      body: JSON.stringify({ language: this.language, text: this.forms().text, ratings: this.comparison.candidates.map((c, i) => ({ ...c, score: scores[i] })) }),
    });
    if (!response.ok) {
      status.textContent = `Not saved: ${((await response.json().catch(() => ({}))) as { error?: string }).error ?? response.status}`;
      this.announcer.say(status.textContent);
      return;
    }
    const label = (c: Candidate) => `${this.engine(c.engine)?.info.label ?? c.engine}${c.voice ? `, ${c.voice}` : ""}`;
    status.textContent = `Saved. ${this.comparison.candidates.map((c, i) => `${LETTERS[i]} was ${label(c)} (${scores[i]})`).join("; ")}.`;
    this.announcer.say(status.textContent);
    $("pl-lab-compare").hidden = true;
    this.comparison = null;
    await this.loadRatings();
  }

  private async loadRatings(): Promise<void> {
    const ratings = (await (await fetch(this.config.urls.ratings)).json()) as Rating[];
    const rows = summary(ratings).map((r) => this.row([this.config.languages.find((l) => l.code === r.language)?.name ?? r.language, this.engine(r.engine)?.info.label ?? r.engine, r.voice, FEED_LABELS[r.feed as Feed] ?? r.feed, String(r.count), r.mean.toFixed(2)]));
    $("pl-lab-summary").querySelector("tbody")!.replaceChildren(...rows);
  }

  private row(cells: (string | Node)[]): HTMLTableRowElement {
    const tr = document.createElement("tr");
    for (const cell of cells) {
      const td = document.createElement("td");
      td.append(cell);
      tr.append(td);
    }
    return tr;
  }

  // ---- listen ---------------------------------------------------------------------------

  private fillRecognisers(): void {
    const select = $<HTMLSelectElement>("pl-lab-recogniser");
    const fallback = this.config.defaults.asr[this.language]?.engine;
    select.replaceChildren();
    const groups = new Map<string, HTMLOptGroupElement>();
    for (const r of recognisers(this.config, this.models)) {
      if (!groups.has(r.group)) {
        const group = document.createElement("optgroup");
        group.label = r.group;
        groups.set(r.group, group);
        select.append(group);
      }
      const option = new Option(r.label, r.id, false, r.id === fallback);
      option.disabled = r.id !== "local" && !this.config.cloud;
      groups.get(r.group)!.append(option);
    }
    $("pl-lab-compare-set").textContent = comparisonSet(this.config, this.models).filter((id) => id !== "local").map((id) => id.replace(/^(stt|chat):/, "")).join(", ");
    const name = this.config.languages.find((l) => l.code === this.language)?.name ?? this.language;
    $("pl-lab-listen-language").textContent = name;
    this.root.querySelectorAll("[data-lab-language]").forEach((span) => (span.textContent = name));
  }

  private async toggleRecording(): Promise<void> {
    const button = $<HTMLButtonElement>("pl-lab-record");
    const status = $("pl-lab-record-status");
    try {
      if (this.recorder.recording) {
        this.recording = await this.recorder.stop();
        button.textContent = "Record";
        button.setAttribute("aria-pressed", "false");
        const player = $<HTMLAudioElement>("pl-lab-recording");
        player.src = URL.createObjectURL(this.recording.wav);
        player.hidden = false;
        status.textContent = `Recorded ${this.recording.seconds.toFixed(1)} s.`;
      } else {
        await this.recorder.start();
        button.textContent = "Stop";
        button.setAttribute("aria-pressed", "true");
        status.textContent = "Recording… click Stop when done.";
      }
    } catch (error) {
      status.textContent = `The microphone didn't work: ${error instanceof Error ? error.message : error}`;
    }
    this.announcer.say(status.textContent ?? "");
  }

  private async runRecognisers(engines: string[]): Promise<void> {
    const status = $("pl-lab-listen-status");
    if (!this.recording) {
      status.textContent = "Record something first.";
      this.announcer.say(status.textContent);
      return;
    }
    const language = this.language;
    const expected = $<HTMLInputElement>("pl-lab-expected").value.trim();
    const canonicalExpected = Script.normalise(expected, language);
    const tbody = $("pl-lab-results").querySelector("tbody")!;
    tbody.replaceChildren();
    status.textContent = `Transcribing with ${engines.length === 1 ? "one recogniser" : `${engines.length} recognisers`}…`;
    let done = 0;
    await Promise.all(engines.map(async (engine) => {
      const name = recognisers(this.config, this.models).find((r) => r.id === engine)?.label ?? engine;
      try {
        const t = await transcribe(this.config.urls.transcriptions, this.csrf, {
          engine, language, wav: this.recording!.wav, expected, known: $<HTMLInputElement>("pl-lab-known").value, hint: $<HTMLInputElement>("pl-lab-hint").checked, cleanup: $<HTMLInputElement>("pl-lab-cleanup").checked,
        });
        const rate = (text: string) => (expected ? `${Math.round(cer(canonicalExpected, text).rate * 100)}%` : "–");
        const dropped = t.heard.dropped?.length ? ` [sent without: ${t.heard.dropped.join(", ")}]` : "";
        const cleaned = t.cleaned?.text ?? (t.cleanup_error ? `Clean-up failed: ${t.cleanup_error}` : "–");
        tbody.append(this.row([name, `${t.heard.text}${t.canonical !== t.heard.text ? ` (${t.canonical})` : ""}${dropped}`, cleaned, rate(t.canonical), t.cleaned ? rate(t.cleaned.text) : "–",
          `${(t.heard.ms / 1000).toFixed(1)} s`, t.heard.cost == null ? "–" : `$${t.heard.cost.toFixed(5)}`]));
      } catch (error) {
        tbody.append(this.row([name, `Failed: ${error instanceof Error ? error.message : error}`, "–", "–", "–", "–", "–"]));
      }
      done += 1;
    }));
    status.textContent = `Done: ${done} ${done === 1 ? "result" : "results"} in the table.`;
    this.announcer.say(status.textContent);
  }

  // ---- clips ----------------------------------------------------------------------------

  private async loadClips(): Promise<void> {
    const clips = (await (await fetch(this.config.urls.clips)).json()) as Clip[];
    const rows = clips.map((clip) => {
      const audio = document.createElement("audio");
      audio.controls = true;
      audio.preload = "none";
      audio.src = `${this.config.urls.clips}/${clip.id}/audio`;
      audio.setAttribute("aria-label", `Recording ${clip.id}`);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "mt-link-button";
      remove.textContent = `Delete recording ${clip.id}`;
      remove.addEventListener("click", () => void this.deleteClip(clip.id));
      const said = document.createElement("span");
      said.append(clip.transcript, document.createElement("br"));
      if (isIndic(clip.language)) {
        const deva = document.createElement("span");
        deva.lang = "hi-Deva";
        deva.textContent = clip.devanagari;
        said.append(deva);
      } else said.append(clip.accent ?? "");
      return this.row([this.config.languages.find((l) => l.code === clip.language)?.name ?? clip.language, said, clip.speaker, clip.fluency, `${clip.seconds.toFixed(1)} s`, audio, remove]);
    });
    $("pl-lab-clips").querySelector("tbody")!.replaceChildren(...rows);
  }

  private async saveClip(): Promise<void> {
    const status = $("pl-lab-clip-status");
    if (!this.recording) {
      status.textContent = "Record something first.";
      this.announcer.say(status.textContent);
      return;
    }
    const body = new FormData();
    body.set("audio", this.recording.wav, "clip.wav");
    body.set("language", this.language);
    if (this.language === "fr") body.set("accent", this.accent);
    body.set("transcript", $<HTMLInputElement>("pl-lab-transcript").value || $<HTMLInputElement>("pl-lab-expected").value);
    body.set("speaker", $<HTMLInputElement>("pl-lab-speaker").value);
    body.set("meant", $<HTMLInputElement>("pl-lab-meant").value);
    body.set("fluency", document.querySelector<HTMLInputElement>("input[name=pl-lab-fluency]:checked")?.value ?? "learner");
    if ($<HTMLInputElement>("pl-lab-consent").checked) body.set("consent", "1");
    const response = await fetch(this.config.urls.clips, { method: "POST", body, headers: { "X-CSRF-Token": this.csrf } });
    const json = (await response.json().catch(() => ({}))) as { error?: string; id?: number };
    status.textContent = response.ok ? `Saved as recording ${json.id}.` : `Not saved: ${json.error ?? response.status}`;
    this.announcer.say(status.textContent);
    if (response.ok) {
      $<HTMLInputElement>("pl-lab-consent").checked = false; // consent is given per recording
      await this.loadClips();
    }
  }

  private async deleteClip(id: number): Promise<void> {
    const response = await fetch(`${this.config.urls.clips}/${id}`, { method: "DELETE", headers: { "X-CSRF-Token": this.csrf } });
    $("pl-lab-clip-status").textContent = response.ok ? `Recording ${id} deleted.` : `Couldn't delete recording ${id}.`;
    this.announcer.say($("pl-lab-clip-status").textContent!);
    await this.loadClips();
    $<HTMLButtonElement>("pl-lab-save-clip").focus(); // the deleted row's button is gone
  }

  // ---- wiring ---------------------------------------------------------------------------

  private wire(): void {
    this.root.querySelectorAll<HTMLInputElement>('input[name="pl-lab-language"]').forEach((radio) =>
      radio.addEventListener("change", () => {
        this.changeLine();
        this.updateForms();
        void this.fillEngines();
        this.fillRecognisers();
        this.fillCandidates();
      }),
    );
    $("pl-lab-line").addEventListener("input", () => this.updateForms());
    $("pl-lab-stress").addEventListener("change", () => this.updateForms());
    this.root.querySelectorAll('input[name="pl-lab-accent"]').forEach((radio) => radio.addEventListener("change", () => this.updateForms()));
    $("pl-lab-expected").addEventListener("input", (e) => ((e.target as HTMLElement).dataset.edited = "1"));
    $("pl-lab-engine").addEventListener("change", () => void this.fillVoices($("pl-lab-engine"), $("pl-lab-voice"), $("pl-lab-feed")));
    $("pl-lab-speak").addEventListener("click", () => void this.speak());
    $("pl-lab-keep").addEventListener("click", () => this.keep());
    $("pl-lab-compare-start").addEventListener("click", () => void this.startComparison());
    $("pl-lab-compare-save").addEventListener("click", () => void this.saveRatings());
    $("pl-lab-record").addEventListener("click", () => void this.toggleRecording());
    $("pl-lab-transcribe").addEventListener("click", () => void this.runRecognisers([$<HTMLSelectElement>("pl-lab-recogniser").value]));
    $("pl-lab-transcribe-all").addEventListener("click", () => void this.runRecognisers(comparisonSet(this.config, this.models)));
    $("pl-lab-save-clip").addEventListener("click", () => void this.saveClip());
  }
}
