import type { Object3D } from "three";
import { CableClient, type Subscription } from "../framework/cable/CableClient";
import { ChatAlerts } from "../framework/chat/ChatAlerts";
import { ChatPanel } from "../framework/chat/ChatPanel";
import { ActionButton } from "../framework/grid/ActionButton";
import { inReach } from "../framework/grid/ActionTarget";
import { MoveReporter } from "../framework/grid/MoveReporter";
import { MAX_FRAME, WALK_SPEED, advance, facingFor } from "../framework/grid/Movement";
import { findPath } from "../framework/grid/Pathfinder";
import { PathFollower } from "../framework/grid/PathFollower";
import { nearest } from "../framework/grid/Picking";
import { PortalWatch } from "../framework/grid/PortalWatch";
import { Roster } from "../framework/grid/Roster";
import { parseUsables, type MapUsable } from "../framework/grid/Usables";
import { Walkability } from "../framework/grid/Walkability";
import { cellOf, type PlayerState, type Vec2 } from "../framework/grid/types";
import { keyLabel } from "../framework/input/ActionKeys";
import { KeyboardInput } from "../framework/input/KeyboardInput";
import { DevicePreferences } from "../framework/media/DevicePreferences";
import { LocalMedia } from "../framework/media/LocalMedia";
import { MediaGate } from "../framework/media/MediaGate";
import { SpeakerOutput } from "../framework/media/SpeakerOutput";
import { CallLines } from "../framework/three/CallLines";
import { keysToWorldDirection } from "../framework/three/core/ScreenDirection";
import { Announcer } from "../framework/ui/Announcer";
import { ConnectionNotice } from "../framework/ui/ConnectionNotice";
import type { RosterPanel } from "../framework/ui/RosterPanel";
import { icon } from "../framework/ui/icons";
import { SignDialog } from "../framework/ui/SignDialog";
import { CallSession, type VideoMode } from "../framework/video/CallSession";
import { arrival } from "./core/Arrival";
import catalogue from "./core/catalogue.json";
import { hallAt, hallSizes, hallsIn, type Hall } from "./core/Halls";
import { ModelLibrary } from "../framework/three/ModelLibrary";
import { Bookshops } from "./Bookshops";
import { Dreamland, nearestOf } from "./Dreamland";
import { isCastleDoor, LANDINGS, WitchCastle, type Landing } from "./WitchCastle";
import { parseOutfit, type Outfit } from "./core/Outfits";
import { gestureClip, type Line } from "./core/Conversation";
import { LANGUAGE_NAMES, type LanguageCode } from "./core/Languages";
import { VOICE_KEY, voiceOn, welcome, type WorldSpeech } from "./speech/core/Speaking";
import { FanfarePlayer } from "./speech/FanfarePlayer";
import { Ears } from "./speech/Ears";
import { WorldVoice } from "./speech/WorldVoice";
import { bagAfter, found, itemPhrase, itemSources, notTakenWords, outcomeWords, parseItem, parseItems, parseOutcome, type Item, type ItemSource, type QuestOutcome } from "./core/Items";
import { chime, fanfare, isGreat, smallFanfare } from "./core/Fanfare";
import { parseJournal, parseNext, stepWords, type Journal } from "./core/Journal";
import { pointedAt } from "./core/Pointing";
import { parseLibrary } from "./core/Library";
import { MapData, missingFor, type EraKey, type Portal } from "./core/MapData";
import { meditationPlaces, nearestWay, type MeditateChoice, type MeditationPlace } from "./core/Meditation";
import { Backdrop } from "./core/Pace";
import { merveille, modelOf, type Merveille } from "./core/Merveilles";
import { parseMonsters } from "./core/Monsters";
import { obstacleWords, spellsIn } from "./core/Spells";
import type { Scripts } from "./core/ScriptChoice";
import { parseWords } from "./core/Words";
import { catalogueWord, langOf, plainName, written, type Writing } from "./core/Writing";
import { Figure } from "./render/Figure";
import { Follower } from "./render/Follower";
import { PaliView } from "./render/PaliView";
import { Studio } from "./render/Studio";
import { CharacterDialog, type CharacterTab } from "./ui/CharacterDialog";
import { VoiceChoice } from "./ui/VoiceChoice";
import type { Named } from "./core/Pictures";
import { ConversationPanel, nameIn, npcOf, type Npc } from "./ui/ConversationPanel";
import { drawWritten } from "./ui/drawWritten";
import { MeditateDialog } from "./ui/MeditateDialog";
import { MerveillesTab } from "./ui/MerveillesTab";
import { NextHint } from "./ui/NextHint";
import { inBoth } from "./ui/nextUp";
import { celebrated, QuestCard } from "./ui/QuestCard";
import { QuestList } from "./ui/QuestList";
import { SleepDialog, type SleepChoice } from "./ui/SleepDialog";
import { SpellBook } from "./ui/SpellBook";
import { SCRIPT_EVENT, ScriptSwitch } from "./ui/ScriptSwitch";
import { drawSign, signWords } from "./ui/signWords";
import { WordGloss } from "./ui/WordGloss";
import { WordsDialog } from "./ui/WordsDialog";

/** How the page greets you after sleeping (GameConfig.slept). */
const ARRIVALS = {
  asleep: "You're dreaming.",
  awake: "You wake up.",
  fainted: "Out of hearts! You wake up somewhere safe, with everything you had.",
  freed: "You were stuck, with no way out. Now you're somewhere safe, with everything you had.",
} as const;

const HALL_SIZES = hallSizes(catalogue.models);

export interface GameConfig {
  readonly username: string;
  readonly mapId: number;
  readonly mapSlug: string;
  readonly mapName: string;
  readonly mapUrl: string;
  /** Where the models are: public/pali/assets. */
  readonly assetsUrl: string;
  /** The space's front door: /pali/spaces/<slug>. Its maps live under it. */
  readonly spaceUrl: string;
  readonly spaceName: string;
  readonly videoMode: VideoMode;
  /** How the HUD names when (and abroad, where) this is ("the time of the Buddha", "Québec, today"). */
  readonly period: string;
  /** What's spoken here (Pali::Region#languages), the one chosen unless the player picks another first. */
  readonly languages: readonly LanguageCode[];
  /** How words are written here, but for the script switches: which French, how much Japanese the player reads. */
  readonly writing: Pick<Writing, "french" | "reader">;
  readonly player: PlayerState;
  /** What the player carries (Pali::Catalogue::Item#as_wire, raw). */
  readonly bag: unknown;
  /** Where they are with every quest (Pali::Journal, raw). */
  readonly journal: unknown;
  /** Everyone who lives in this country and time, by name: whoever may be talked about. */
  readonly people: readonly Named[];
  /** They arrived by meditating (they open their eyes here). */
  readonly meditated: boolean;
  /** They arrived by falling asleep, by waking up from a dream, by running out of hearts in one, or out of a place there was no way out of. */
  readonly slept: keyof typeof ARRIVALS | null;
  /** They came into this room of the witch's castle by its zipline, slide or pole. */
  readonly landed: Landing | null;
  /** Whose castle this is, if it's somebody else's. */
  readonly host: string | null;
  /** Gold coins they have. */
  readonly coins: number;
  /** The weapon in their hand, by its item (null: whichever's best). */
  readonly wielding: string | null;
  /** The merveilles they have, and the one that follows them (its key): the dream realm's. */
  readonly merveilles: readonly Merveille[];
  readonly companion: string | null;
  /** Where the bookshops send what you read aloud, draw or write. */
  readonly recitalsUrl: string;
  readonly drawingsUrl: string;
  /** The browser voices NPCs may speak with (Pali::Speech::Config#to_world, parsed). */
  readonly speech: WorldSpeech;
  /** Where push-to-talk sends what it hears, and the longest clip; none if listening isn't available. */
  readonly hearing: { readonly url: string; readonly keepUrl: string | null; readonly maxSeconds: number } | null;
}

const NOTE_MS = 5000;
const BED_HEIGHT = 0.24; // what lies in a bed lies this high (script/pali/models)
const FADE_MS = 1500; // the slow fade between times (none under reduced motion)


const FOOT_MS = 1000;
const HEARTBEAT_MS = 15_000;
const cellHere = ({ x, z }: Vec2): Vec2 => ({ x: Math.round(x), z: Math.round(z) });

/**
 * Imperative shell for the Pali world: wires the cable, input, renderer,
 * chat and calls to the framework's grid core (Roster, Movement,
 * Walkability, MoveReporter, PortalWatch). Signs can be read, and the
 * people who live here talked to (ConversationPanel). You can sit to
 * meditate (MeditateDialog), and at a place that opens onto another time,
 * open your eyes there; take things (Kāḷī, led on her rope, follows you:
 * Follower, as does whoever a quest has you bring along); see yourself,
 * what you carry and your quests (CharacterDialog), what's next (NextHint)
 * and the words you've met (WordsDialog). You can fall asleep in a bed (SleepDialog), into the dream
 * realm and out of it; its gates, fights and magic are Dreamland's. There
 * you can eat what the underground train cooked, and a merveille may
 * follow you; its train is a page of its own (ride/RideGame), and the witch's castle is WitchCastle's. A
 * finished quest gets a big fanfare and its card (QuestCard), and each step a
 * small one and a smaller card; both are told as notes, in the conversation if
 * it's open.
 */
export class PaliGame {
  private readonly library: ModelLibrary;
  private readonly keyboard = new KeyboardInput();
  private readonly cable = new CableClient();
  private readonly figures = new Map<string, Figure>();
  private readonly prefs = new DevicePreferences();
  private readonly media = new LocalMedia(this.prefs);
  private readonly speaker = new SpeakerOutput();
  private readonly callLines = new CallLines();
  private readonly announcer: Announcer;
  private readonly reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  private rosterLoaded = false;
  private view!: PaliView;
  private map!: MapData;
  private walk!: Walkability;
  /** Where to walk on to, once down from a high place. */
  private onward: Vec2 | null = null;
  private self!: Figure;
  private subscription!: Subscription;
  private call!: CallSession;
  private actions!: ActionButton;
  private signs!: SignDialog;
  private talk!: ConversationPanel;
  private voice!: WorldVoice;
  /** The people who live here, by persona: who they are and their body. */
  private readonly npcs = new Map<string, { npc: Npc; figure: Figure }>();
  private connection!: ConnectionNotice;
  /** Clicked a sign: read it on arrival. */
  private pendingUse: MapUsable | null = null;
  private roster = Roster.empty();
  private reporter = MoveReporter.start();
  private portals!: PortalWatch;
  private portalLabels: Object3D[] = [];
  private path = PathFollower.idle;
  private hovered: Figure | null = null;
  private leaving = false;
  private facing: number;
  private lastFrame = 0;
  private readonly backdrop = new Backdrop();
  /** The halls you can walk into, and the one you're in (its roof cut away). */
  private halls: Hall[] = [];
  private inHall: Hall | undefined;
  private writing: Writing;
  private bag: Item[] = [];
  /** Something you carry that follows you (an animal you lead). */
  private follower: Follower | null = null;
  /** People you're bringing along, by persona. */
  private readonly brought = new Map<string, Follower>();
  /** The merveille that follows you in the dream realm, and its key. */
  private companion: Follower | null = null;
  private companionKey: string | null;
  private merveilles: MerveillesTab | null = null;
  private journal: Journal = parseJournal(null);
  private studio: Studio | null = null;
  private character!: CharacterDialog;
  private questList!: QuestList;
  private hint!: NextHint;
  /** Things on the map to take, by the items they give. */
  private sources: ItemSource[] = [];
  private places: MeditationPlace[] = [];
  private meditation!: MeditateDialog;
  private words!: WordsDialog;
  /** Where you sit, while the meditation dialog is open. */
  private seat: MapUsable | null = null;
  private sleeping!: SleepDialog;
  private bed: MapUsable | null = null;
  /** The dream realm's monsters and magic (null in the waking world). */
  private dream: Dreamland | null = null;
  /** The witch's castle's ways and toys (null in the waking world). */
  private castle: WitchCastle | null = null;
  private outfit: Outfit;
  private raised = false;
  private spells: SpellBook | null = null;
  /** What's gone from this map for you: cells ("x,z") cleared by a spell, or whose thing you took. */
  private readonly gone = new Set<string>();
  /** What you took from here before: not to be seen, though what it lay on is still in the way. */
  private readonly had = new Set<string>();
  private shops: Bookshops | null = null;
  /** People who aren't here until something's done (an object's awaits): not to be seen, met or bumped into. */
  private readonly expected = new Set<string>();
  private usables: MapUsable[] = [];
  private wielding: string | null;
  private quests!: QuestCard;
  /** The thing being read or drawn at. */
  private reading: Vec2 = { x: 0, z: 0 };
  private readonly fanfares = new FanfarePlayer();
  private coins: number;
  private note!: HTMLElement;
  private noteTimer = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly config: GameConfig,
    private readonly rosterPanel: RosterPanel,
    private readonly overlay: HTMLElement,
  ) {
    this.facing = config.player.facing;
    this.coins = config.coins;
    this.wielding = config.wielding;
    this.companionKey = config.companion;
    this.outfit = parseOutfit((config.player as unknown as Record<string, unknown>).outfit);
    this.writing = { ...config.writing, ...ScriptSwitch.current() };
    this.library = new ModelLibrary(config.assetsUrl);
    this.speaker.follow(this.media);
    this.announcer = new Announcer(root);
  }

  async start(): Promise<void> {
    this.showOverlay(`Loading ${this.config.mapName}…`);
    const mapData = (await (await fetch(this.config.mapUrl, { headers: { Accept: "application/json" } })).json()).map_data;
    this.map = MapData.parse(mapData);
    for (const o of this.map.objects) if (o.awaits) this.expected.add(`${o.x},${o.z}`);
    this.walk = this.walkable();
    this.halls = hallsIn(this.map.objects, HALL_SIZES);
    this.view = new PaliView(this.root, this.map.era);
    window.addEventListener("resize", () => this.backdrop.lost()); // the view has just been given its new size
    this.actions = new ActionButton(this.root, this.announcer, (action, data) => this.performAction(action, data), () => this.keyboard.letters);
    this.usables = parseUsables(mapData.usables);
    this.offerUsables();
    this.signs = new SignDialog(this.root, "pl", (action, data) => this.performAction(action, data), this.announcer);
    const words = signWords(mapData.usables);
    const gloss = new WordGloss("pl-sign-gloss", () => this.writing, (language, lemma) => this.performAction("glossed", { language, lemma }));
    this.signs.onText = (text, { x, z }) => {
      const sign = words.get(`${x},${z}`);
      if (sign) drawSign(text, sign, gloss, this.writing);
    };
    this.talk = new ConversationPanel(this.root, { era: this.map.era, region: this.map.region, languages: this.config.languages }, this.config.assetsUrl, this.writing,
      (action, data) => this.performAction(action, data), (this.voice = new WorldVoice(this.config.speech, this.writing.french, VoiceChoice.current())), this.ears("conversation"));
    this.studio = Studio.open(this.library, () => this.reducedMotion.matches);
    if (this.studio) this.talk.live(this.studio, `characters/${this.characterModel(this.config.player.character)}`);
    this.talk.knows(this.config.people);
    this.talk.onReply = (id, line) => this.npcReplied(id, line);
    this.talk.onClose = () => this.view.canvas.focus({ preventScroll: true });
    this.places = meditationPlaces(mapData.usables);
    this.sources = itemSources(mapData.usables);
    this.meditation = new MeditateDialog(this.root);
    this.meditation.onChoose = (choice) => this.meditated(choice);
    this.sleeping = new SleepDialog(this.root, this.map.era === "dream");
    this.sleeping.onChoose = (choice) => this.slept(choice);
    this.shops = new Bookshops(this.root, parseLibrary(mapData.library),
      { recitalsUrl: this.config.recitalsUrl, drawingsUrl: this.config.drawingsUrl, username: this.config.username, listens: this.config.hearing !== null },
      {
        arrive: () => this.subscription?.perform("move", { x: this.self.position.x, z: this.self.position.z, facing: this.facing }),
        finishedStory: () => this.performAction("finished_story", { ...this.reading }),
        quest: (outcome) => this.questStep(outcome),
        leave: () => this.view.canvas.focus({ preventScroll: true }),
        voice: this.voice.canSpeak("fr") ? { speak: (text) => void this.voice.speak({ text, code: "fr" }, null, { slow: true }), stop: () => this.voice.stop() } : null,
      });
    this.quests = new QuestCard(this.root, this.config.assetsUrl);
    this.openCharacterScreen();
    this.words = new WordsDialog(this.root, this.writing, () => this.performAction("words", {}));
    this.words.dialog.addEventListener("close", () => this.view.canvas.focus({ preventScroll: true }));
    this.note = document.createElement("div");
    this.note.className = "pl-note";
    this.note.hidden = true;
    this.note.setAttribute("aria-hidden", "true"); // said by the announcer
    this.root.append(this.note);
    this.bag = parseItems(this.config.bag);
    this.actions.onTalk = (usable) => this.talkTo(usable);
    document.addEventListener(SCRIPT_EVENT, (e) => this.rewrite((e as CustomEvent<Scripts>).detail));
    this.keyboard.onAction = (action) => {
      if (action === "use") this.actions.use();
      else this.dream?.attack();
    };
    this.describeCanvas();
    await this.view.addMap(this.map, this.library);
    this.view.add(this.callLines.root);
    this.addPortalLabels();
    this.addNpcs(mapData.usables);
    if (this.map.era === "dream") this.dreamUp(mapData.monsters);

    const start = this.walk.canOccupy(this.config.player.x, this.config.player.z) ? this.config.player : { ...this.config.player, ...this.map.spawn };
    this.self = this.figureFor(start, false);
    this.view.add(this.self.root);
    if (this.map.era === "dream") this.openCastle(mapData.usables);
    this.view.follow(this.self.position, 0, true);
    this.portals = PortalWatch.at(start);
    this.root.dataset.selfCell = cellOf(start);
    this.renderBag();
    this.syncFollower();
    this.syncCompanion();
    this.keepJournal(parseJournal(this.config.journal));
    this.view.render();
    this.hideOverlay();
    if (this.config.meditated || this.config.slept) this.fade(false); // opening your eyes
    if (this.config.slept === "fainted" || this.config.slept === "freed") this.showNote([ARRIVALS[this.config.slept]], []);
    if (this.config.landed) this.castle?.land(this.config.landed);

    // Start keyboard users in the world. The camera and mic are asked for when a call starts (MediaGate).
    this.view.canvas.focus({ preventScroll: true });

    this.listenForPointer();
    this.connect();
    this.root.dataset.ready = "true";
    requestAnimationFrame((t) => this.frame(t));
    this.welcome();
  }

  /** A short welcome in the first language spoken here: it loads the voice before the first reply, and plays if voices are on (pali/speech/WorldVoice). */
  private welcome(): void {
    void this.voice.welcome(welcome(this.map.era, this.map.region), this.voicesOn()).then((how) => { this.root.dataset.welcome = how; });
  }

  private voicesOn(): boolean {
    try {
      return voiceOn(window.localStorage.getItem(VOICE_KEY));
    } catch {
      return true; // storage refused
    }
  }

  private figureFor(p: PlayerState, remote: boolean): Figure {
    const figure = new Figure(p.username, p, remote);
    figure.setHeight(this.map.heightAt(p));
    figure.wear(parseOutfit((p as unknown as Record<string, unknown>).outfit));
    void figure.load(this.library, `characters/${this.characterModel(p.character)}`);
    return figure;
  }

  /** A character's model and picture in this map's era: "<id>-<era>" (Pali::Character.model). */
  private characterModel(character: string): string {
    const era: EraKey = this.map.era;
    return `${character}-${era}`;
  }

  private connect(): void {
    this.cable.onUnauthorized = () => this.evicted();
    this.connection = new ConnectionNotice(this.root, this.announcer);
    this.connection.set(false); // until the socket opens
    this.cable.onStatus = (open) => this.connection.set(open);
    this.subscription = this.cable.subscribe(
      { channel: "Pali::MapChannel", map_id: this.config.mapId },
      {
        received: (msg) => this.receive(msg),
        rejected: () => this.showMessage(`Couldn't join ${this.config.mapName}. It may be full.`),
      },
    );
    this.call = new CallSession(
      this.root, this.config.username, this.config.videoMode, this.media, this.speaker,
      (action, data) => this.subscription.perform(action, data),
      (username) => this.pictureOf(username),
      new MediaGate(this.root, this.media, this.speaker, this.prefs),
    );
    const chat = new ChatPanel(this.root, this.root.querySelector<HTMLElement>(".pl-hud--top-right")!,
      { username: this.config.username, mapId: this.config.mapId, channel: "Pali::ChatChannel", namesUrl: "/pali/names" },
      this.cable, new ChatAlerts(this.speaker, "Pali"));
    this.call.onChange = () => {
      this.renderRoster();
      chat.setCallThread(this.call.callThread());
    };
    this.call.announce = (text) => this.announcer.say(text);
    this.bindPlaces();
    this.rosterPanel.onAction = (username) => this.call.activate(username);
    this.cable.connect();
    // Leave the map as soon as the page goes away, so others see us go immediately.
    window.addEventListener("pagehide", () => {
      this.media.stop();
      this.cable.close();
    });
    window.setInterval(() => this.subscription.perform("heartbeat"), HEARTBEAT_MS);
  }

  /** A player's picture for their call tile: their character's portrait in this era. */
  private pictureOf(username: string): string | null {
    const character = this.roster.get(username)?.character;
    return character ? `${this.config.assetsUrl}/characters/previews/${this.characterModel(character)}.png` : null;
  }

  private receive(msg: Record<string, unknown>): void {
    if (msg.type === "conversation" && Number.isInteger(msg.level)) { // Japanese: how much of it they read by now
      this.rewrite({ reader: { level: msg.level as number, known: new Set(Array.isArray(msg.known) ? msg.known.map(String) : []) } });
    }
    if (this.dream?.receive(msg) || this.castle?.receive(msg)) return;
    if (this.talk.receive(msg) || this.actions.receive(msg) || this.signs.receive(msg)) return;
    switch (msg.type) {
      case "roster":
        this.setRoster(Roster.of(msg.players as PlayerState[]));
        break;
      case "player_joined":
        this.setRoster(this.roster.with(msg.player as PlayerState));
        break;
      case "player_left":
        this.setRoster(this.roster.without(msg.username as string));
        break;
      case "player_moved":
        if (!this.isSelf(msg.username as string)) {
          this.setRoster(this.roster.moved(msg.username as string, msg.x as number, msg.z as number, msg.facing as number));
        }
        break;
      case "evicted":
        this.evicted();
        return;
      case "map_updated": // there's no editor yet; a changed map is simply reloaded
        window.location.reload();
        return;
      case "quest": {
        const outcome = parseOutcome(msg);
        if (outcome) this.questStep(outcome);
        return;
      }
      case "journal":
        this.keepJournal(parseJournal(msg));
        return;
      case "took": { // into the bag, for no quest
        const item = parseItem(msg.item);
        if (item) this.questStep(found(item));
        return;
      }
      case "not_taken": {
        const source = this.sources.find((l) => l.item === msg.item);
        const usable = source && this.actions.at(source.x, source.z);
        this.showNote([notTakenWords(String(msg.reason), usable?.name ?? "it", source?.follows ?? false)], []);
        return;
      }
      case "dressed":
        if (this.isSelf(String(msg.username))) this.castle?.dressed(msg.outfit);
        else this.figures.get(String(msg.username).toLowerCase())?.wear(parseOutfit(msg.outfit));
        return;
      case "boarded":
        this.board();
        return;
      case "ate": {
        const item = parseItem(msg.item);
        if (item) this.ate(item);
        return;
      }
      case "gave": {
        const item = parseItem(msg.item);
        const npc = this.npcs.get(String(msg.npc))?.npc;
        if (item) this.gave(item, npc ? this.plainNameOf(npc) : "them");
        return;
      }
      case "following":
        this.companionKey = merveille(msg.merveille)?.key ?? null;
        this.syncCompanion();
        this.merveilles?.show(this.config.merveilles, this.companionKey);
        this.announcer.say(this.companionKey ? `${merveille(this.companionKey)!.name} follows you.` : "Nobody follows you now.");
        return;
      case "travel":
        if (typeof msg.to === "string") this.timeTravel(msg.to, typeof msg.sleep === "string" ? msg.sleep : null);
        return;
      case "words":
        this.words.show(parseWords(msg));
        return;
      case "map_deleted":
      case "space_closed":
        this.leave(`You can't stay in ${this.config.mapName} any more.`);
        return;
    }
    this.call.receive(msg);
  }

  private setRoster(next: Roster): void {
    const membershipChanged = next.size !== this.roster.size || next.players().some((p) => !this.roster.has(p.username));
    if (membershipChanged) this.announceRoster(next);
    this.roster = next;
    this.renderRoster();
    this.syncFigures();
    if (membershipChanged) this.call.rosterChanged(next);
  }

  /** Tells screen-reader users where and when they are, and who's here, on arrival; then who comes and goes. */
  private announceRoster(next: Roster): void {
    const others = (r: Roster) => r.players().map((p) => p.username).filter((u) => !this.isSelf(u));
    const map = this.config.mapName;
    if (!this.rosterLoaded) {
      this.rosterLoaded = true;
      const how = this.config.meditated ? "You open your eyes. " : this.config.slept ? `${ARRIVALS[this.config.slept]} ` : this.config.landed ? `${LANDINGS[this.config.landed]} ` : "";
      this.announcer.say(`${how}${arrival(this.placeName(), this.config.period, others(next))}${this.config.host ? ` This is ${this.config.host}'s castle.` : ""}`);
      return;
    }
    const { joined, left } = this.roster.changesTo(next);
    for (const name of joined.filter((u) => !this.isSelf(u))) this.announcer.say(`${name} joined ${map}.`);
    for (const name of left.filter((u) => !this.isSelf(u))) this.announcer.say(`${name} left ${map}.`);
  }

  /**
   * The place's name for announcements: always in Latin, since the live
   * region is English and a screen reader may have no voice for Devanagari
   * or Japanese.
   */
  private placeName(): string {
    const place = this.map.place;
    return place ? plainName(place, place.lang) : this.config.mapName;
  }

  private renderRoster(): void {
    this.rosterPanel.render(this.roster.players(), this.config.username, (u) => this.call.actionFor(u));
  }

  private syncFigures(): void {
    for (const p of this.roster.players()) {
      if (this.isSelf(p.username)) continue;
      const key = p.username.toLowerCase();
      const figure = this.figures.get(key);
      if (figure) {
        figure.setState(p.x, p.z, p.facing);
        figure.setHeight(this.map.heightAt(p));
      }
      else {
        const added = this.figureFor(p, true);
        this.figures.set(key, added);
        this.view.add(added.root);
      }
    }
    for (const [key, figure] of this.figures) {
      if (!this.roster.has(key)) {
        figure.dispose();
        this.figures.delete(key);
      }
    }
  }

  private frame(now: number): void {
    const gap = this.lastFrame ? now - this.lastFrame : 0;
    const dt = this.lastFrame ? Math.min(MAX_FRAME, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now;
    const still = this.reducedMotion.matches;
    if (!this.leaving) this.moveSelf(dt, now);
    this.showInside();
    this.view.tick(dt, still);
    this.follower?.update(this.self.position, this.facing, dt, still);
    this.companion?.update(this.self.position, this.facing, dt, still);
    for (const follower of this.brought.values()) follower.update(this.self.position, this.facing, dt, still);
    for (const figure of this.figures.values()) figure.update(dt, still);
    for (const { figure } of this.npcs.values()) figure.update(dt, still);
    if (!this.leaving) this.dream?.update(dt, still);
    this.self.update(dt, still);
    this.call.tick(this.self.position, this.roster);
    this.callLines.update(this.call.lines(), (u) => this.positionOf(u), dt);
    this.view.follow(this.self.position, dt, still);
    if (this.backdrop.draws(gap, this.root.querySelector("dialog[open]") !== null)) this.view.render();
    requestAnimationFrame((t) => this.frame(t));
  }

  /** Walking into a hall cuts its roof away (and says where you are); walking out puts it back. */
  private showInside(): void {
    const hall = hallAt(this.halls, this.self.position);
    if (hall === this.inHall) return;
    this.inHall = hall;
    this.view.openRoof(hall);
    if (hall) this.announcer.say(`Inside the ${hall.name}.`);
  }

  private moveSelf(dt: number, now: number): void {
    if (this.castle?.update(dt, this.keyboard.keys)) { // in the air, or on a ladder
      this.path = PathFollower.idle;
      this.pendingUse = null;
      this.self.setMoving(false);
      this.actions.update(this.self.position, this.facing);
      return;
    }
    if (this.onward) this.walkTo(this.onward); // down from a high place
    const from = this.self.position;
    let dir = keysToWorldDirection(this.keyboard.keys);
    let walkFor = dt;
    if (dir.x !== 0 || dir.z !== 0) { // keys cancel click-to-move
      this.path = PathFollower.idle;
      this.pendingUse = null;
    } else if (!this.path.done) {
      const [rest, next] = this.path.steer(from);
      this.path = rest;
      dir = next ?? { x: 0, z: 0 };
      // Stop at the waypoint rather than overshoot a corner on a slow frame.
      walkFor = Math.min(dt, Math.hypot(dir.x, dir.z) / WALK_SPEED);
    }

    const to = advance(from, dir, walkFor, this.walk);
    const moved = to.x !== from.x || to.z !== from.z;
    if (dir.x !== 0 || dir.z !== 0) this.facing = facingFor(dir);
    if (!moved && !this.path.done && dt > 0) this.path = PathFollower.idle; // blocked: give up
    this.self.setState(to.x, to.z, this.facing);
    this.self.setMoving(moved);
    if (!this.self.seated) this.self.setHeight(this.map.heightAt(to));
    this.castle?.push(dt, keysToWorldDirection(this.keyboard.keys), !moved, (cell) => this.walk.canOccupy(cell.x, cell.z), (cell) => this.actions.at(cell.x, cell.z));
    const raised = this.castle?.raised ?? false;
    if (raised !== this.raised) {
      this.raised = raised;
      this.offerUsables();
    }

    const [reporter, report] = this.reporter.observe(to, this.facing, now);
    this.reporter = reporter;
    if (report) {
      this.subscription.perform("move", { ...report });
      this.root.dataset.selfCell = cellOf(report);
      this.setRoster(this.roster.moved(this.config.username, report.x, report.z, report.facing));
    }

    this.actions.update(to, this.facing);
    const pending = this.pendingUse;
    if (pending && this.path.done) {
      this.pendingUse = null;
      if (inReach(to, pending)) {
        this.faceTowards(pending);
        this.actions.useAt(pending);
      }
    }

    const [watch, portal] = this.portals.observe(to, this.map);
    this.portals = watch;
    if (portal) this.goThrough(portal);
  }

  /** Through a portal, unless it's a gate and you lack something it needs: then you're told what. */
  private goThrough(portal: Portal): void {
    const missing = missingFor(portal, this.bag);
    if (missing.length === 0) {
      if (this.castle && isCastleDoor(this.config.mapSlug, portal.to)) return this.castle.knock(portal.to);
      return this.travel(portal.to);
    }
    this.path = PathFollower.idle;
    this.showNote([`${portal.label}: closed. You need ${missing.map(itemPhrase).join(" and ")}.`], missing.map((i) => i.picture));
  }

  /**
   * Sends an action with where we are right now (`at`): moves are only
   * reported every 100 ms, and the server checks reach from where we are.
   * While not connected, says so instead.
   */
  private performAction(action: string, data: Record<string, unknown>): void {
    if (this.leaving) return;
    if (action === "use") { // sitting to meditate needs no server
      const usable = this.actions.at(data.x as number, data.z as number);
      if (usable?.kind === "meditate") return this.sitAt(usable);
      if (usable?.kind === "sleep") return this.lieDown(usable);
      if (usable?.kind === "enchanted") return this.enchanted(usable);
      if (usable?.kind === "locked") return this.locked(usable);
      if (usable && this.castle?.use(usable)) return;
      if (usable?.kind === "ride") return this.performAction("board", { x: usable.x, z: usable.z });
      if (usable?.kind === "bell") return this.performAction("ring", { x: usable.x, z: usable.z });
      if (usable) {
        this.reading = { x: usable.x, z: usable.z };
        if (this.shops?.open(usable.kind)) return;
      }
    }
    if (!this.subscription) return;
    if (!this.connection.online) return this.connection.refuse();
    const at = this.self.position;
    this.subscription.perform(action, { ...data, at: { x: at.x, z: at.z, facing: this.facing } });
    if (this.castle?.foot) window.setTimeout(() => this.backToFoot(), FOOT_MS);
  }

  /**
   * To the server, you're up a ladder only for as long as it takes to reach
   * something: nobody can stand there, should you come back later. (Not at
   * once: messages sent together may be dealt with in any order.)
   */
  private backToFoot(): void {
    const foot = this.castle?.foot ?? this.self.position;
    if (!this.leaving) this.subscription.perform("move", { ...foot, facing: this.facing });
  }

  /** Turns to look at a point, near or far. */
  private lookAt(at: Vec2): void {
    const from = this.self.position;
    if (Math.hypot(at.x - from.x, at.z - from.z) < 0.01) return;
    this.facing = facingFor({ x: at.x - from.x, z: at.z - from.z });
    this.self.setState(from.x, from.z, this.facing);
  }

  /** Turns to face a neighbouring cell (to use what's on it). */
  private faceTowards(target: Vec2): void {
    const dx = target.x - Math.round(this.self.position.x);
    const dz = target.z - Math.round(this.self.position.z);
    if (dx === 0 && dz === 0) return;
    this.facing = facingFor({ x: dx, z: dz });
    this.self.setState(this.self.position.x, this.self.position.z, this.facing);
  }

  /**
   * The menu: "Go to …" walks into that portal, or to the nearest place
   * that opens onto that time, where you sit to meditate; "Character" and
   * "Words I know" open them.
   */
  private bindPlaces(): void {
    const menu = this.root.querySelector<HTMLElement>("#pl-menu");
    menu?.addEventListener("click", (e) => {
      const target = e.target as Element;
      const portal = target.closest<HTMLButtonElement>("[data-portal-to]");
      const time = target.closest<HTMLButtonElement>("[data-travel-to]");
      const words = target.closest("[data-words-open]");
      const bed = target.closest("[data-sleep]");
      const character = target.closest("[data-character-open]");
      if (!portal && !time && !words && !bed && !character) return;
      menu.hidePopover();
      const way = portal && this.map.portals.find((p) => p.to === portal.dataset.portalTo);
      if (way) this.goThrough(way);
      else if (character) this.character.open();
      else if (bed) this.goUse(nearestOf(this.actions.all(), "sleep", this.self.position));
      else if (time) this.goSit(time.dataset.travelTo!);
      else this.words.open();
    });
  }

  /** Walks to the nearest place that opens onto +to+'s time, and sits there. */
  private goSit(to: string): void {
    const place = nearestWay(this.places, to, this.self.position);
    this.goUse(place && this.actions.at(place.x, place.z));
  }

  /** Walks to +usable+ and uses it. */
  private goUse(usable: MapUsable | null | undefined): void {
    if (!usable) return;
    if (inReach(this.self.position, usable)) return this.actions.useAt(usable);
    this.announcer.say(`Walking to the ${usable.name}.`);
    this.walkTo(usable);
    this.pendingUse = usable;
  }

  /** Sits to meditate on (or in, or under) +usable+, facing the way one sits there, and asks what next. */
  private sitAt(usable: MapUsable): void {
    this.path = PathFollower.idle;
    this.pendingUse = null;
    const placed = this.map.objects.find((o) => o.x === usable.x && o.z === usable.z);
    if (placed && this.walk.canOccupy(usable.x, usable.z)) { // on the mat, in the cell
      // Which way one sits there (the catalogue's sit): the way it faces (a cell, open to the pagoda), or away (a mat, towards the teacher's seat).
      const sit = (catalogue.models as Record<string, { sit?: string }>)[placed.model]?.sit;
      this.facing = ((placed.rot + (sit === "back" ? 2 : 0)) * Math.PI) / 2;
      this.self.setState(usable.x, usable.z, this.facing);
    } else this.faceTowards(usable);
    this.self.setSitting(true);
    this.seat = usable;
    const travel = this.places.find((p) => p.x === usable.x && p.z === usable.z)?.travel ?? [];
    this.meditation.open(`the ${usable.name}`, travel);
  }

  private meditated(choice: MeditateChoice): void {
    const seat = this.seat;
    this.seat = null;
    if (choice.kind === "travel" && seat) {
      this.announcer.say("You let go of the present moment…");
      this.performAction("travel", { x: seat.x, z: seat.z, to: choice.to });
      return;
    }
    if (choice.kind === "rise") {
      this.self.setSitting(false);
      this.announcer.say("You get up.");
    }
    this.view.canvas.focus({ preventScroll: true });
  }

  /** Lies down in the bed at +usable+, and asks whether to fall asleep. */
  private lieDown(usable: MapUsable): void {
    this.path = PathFollower.idle;
    this.pendingUse = null;
    const placed = this.map.objects.find((o) => o.x === usable.x && o.z === usable.z);
    if (placed && this.walk.canOccupy(usable.x, usable.z)) {
      this.facing = (placed.rot * Math.PI) / 2;
      this.self.setState(usable.x, usable.z, this.facing);
      this.self.setLying(true, placed.model.startsWith("bed") ? BED_HEIGHT : 0.08);
    } else this.faceTowards(usable);
    this.bed = usable;
    this.sleeping.open();
  }

  private slept(choice: SleepChoice): void {
    const bed = this.bed;
    this.bed = null;
    if (choice === "sleep" && bed) {
      this.announcer.say("Your eyes close…");
      this.performAction("sleep", { x: bed.x, z: bed.z });
    } else {
      this.self.setLying(false);
      this.announcer.say("You get up.");
    }
    this.view.canvas.focus({ preventScroll: true });
  }

  /** The dream realm's monsters, magic and hearts. */
  private dreamUp(monsters: unknown): void {
    const language = this.config.languages[0];
    this.spells = new SpellBook(this.root, this.config.assetsUrl, language, (item) => item.words[language] ?? item.name, this.ears("spell"));
    this.spells.dialog.addEventListener("close", () => this.view.canvas.focus({ preventScroll: true }));
    const game = this;
    this.dream = new Dreamland(this.root, this.announcer, this.view, this.spells, {
      get figure() { return game.self; },
      get bag() { return game.bag; },
      get walk() { return game.walk; },
      face: (at) => this.lookAt(at),
      perform: (action, data) => this.performAction(action, data),
      note: (sentences) => this.showNote(sentences, []),
      remove: (x, z) => this.removeFromMap(x, z),
      took: (x, z) => this.took(x, z),
      reveal: (x, z) => this.reveal(x, z),
      chime: (note) => void this.fanfares.play(chime(note)),
      held: (weapon) => {
        this.wielding = weapon;
        this.renderBag();
      },
    }, parseMonsters(monsters), this.library, language);
  }

  /** The witch's castle: its ways, its toys, its books. */
  private openCastle(usables: unknown): void {
    const game = this;
    this.castle = new WitchCastle(this.root, usables, {
      get figure() { return game.self; },
      get map() { return game.map; },
      get still() { return game.reducedMotion.matches; },
      get outfit() { return game.outfit; },
      set outfit(outfit: Outfit) { game.outfit = outfit; },
      model: `characters/${this.characterModel(this.config.player.character)}`,
      place: (at, facing) => {
        this.facing = facing;
        this.self.setState(at.x, at.z, facing);
      },
      perform: (action, data = {}) => this.performAction(action, data),
      note: (sentences, pictures = []) => this.showNote(sentences, pictures),
      offer: () => this.offerUsables(),
      setBar: (name, open) => this.setBar(name, open),
      leaving: () => { this.leaving = true; },
      go: (slug, how) => this.go(slug, how),
      leave: () => this.view.canvas.focus({ preventScroll: true }),
    }, this.view, this.library, { assets: this.config.assetsUrl, map: (slug) => `${this.config.spaceUrl}/maps/${encodeURIComponent(slug)}.json` }, this.studio, () => this.ears("book"),
    this.voice.canSpeak("fr") ? { speak: (text) => void this.voice.speak({ text, code: "fr" }, null, { slow: true }), stop: () => this.voice.stop() } : null);
    this.castle.begin();
    this.offerUsables();
  }

  /** What bars the way (a drawbridge, a hollow wall) is lifted, or back. */
  private setBar(name: string, open: boolean, still = this.reducedMotion.matches): void {
    for (const o of this.map.objects.filter((it) => it.bar === name)) {
      if (open) this.gone.add(`${o.x},${o.z}`);
      else this.gone.delete(`${o.x},${o.z}`);
    }
    this.view.setBar(name, open, still);
    this.walk = this.walkable();
    this.offerUsables();
    this.addPortalLabels();
  }

  /** Something in the way that a spell clears: what it is, and the spell book if you know any. */
  private enchanted(usable: MapUsable): void {
    const wants = this.map.objects.find((o) => o.x === usable.x && o.z === usable.z)?.spell;
    const spell = this.bag.find((i) => i.key === wants);
    this.dream?.approach(obstacleWords(`the ${usable.name}`, spell, spell?.words[this.config.languages[0]] ?? null), spellsIn(this.bag).length > 0);
  }

  /** A gate or door that nothing in your bag opens: what does. */
  private locked(usable: MapUsable): void {
    this.showNote([usable.name === "stone door" ? "The stone door has a sun, a moon and a star carved on it, and no handle. Something else opens it." : `The ${usable.name} is locked. Whatever lives here is guarding it.`], []);
  }

  /** Whoever waited for what's now done at +x+, +z+ is here. */
  private reveal(x: number, z: number): void {
    for (const o of this.map.objects.filter((it) => it.awaits?.x === x && it.awaits.z === z)) this.expected.delete(`${o.x},${o.z}`);
    for (const { npc, figure } of this.npcs.values()) figure.root.visible = !this.expected.has(`${npc.x},${npc.z}`);
    this.offerUsables();
  }

  private offerUsables(): void {
    const here = this.usables.filter((u) => ![this.gone, this.had, this.expected].some((away) => away.has(`${u.x},${u.z}`)));
    this.actions.setUsables(this.castle?.offered(here) ?? here);
  }

  /** Where you can walk: not what's gone for you, nor who isn't here yet (nor, should they come while you stand there, are you stuck in them). */
  private walkable(): Walkability {
    const open = (o: Vec2) => this.gone.has(`${o.x},${o.z}`) || this.expected.has(`${o.x},${o.z}`);
    return Walkability.fromMap({ width: this.map.width, height: this.map.height, ground: this.map.ground, objects: this.map.objects.filter((o) => !open(o)) });
  }

  /** You took what lay on a cell: it's gone, for you. */
  private took(x: number, z: number): void {
    this.had.add(`${x},${z}`);
    this.view.setObjectShown(x, z, false);
    this.offerUsables();
  }

  /** A spell (or a lever) cleared what was on a cell: it's gone, for you, and no longer in the way. */
  private removeFromMap(x: number, z: number): void {
    const bar = this.map.barAt(x, z);
    if (bar) return this.setBar(bar, true, true);
    this.gone.add(`${x},${z}`);
    this.view.setObjectShown(x, z, false);
    this.walk = this.walkable();
    this.offerUsables();
  }

  /** The server agreed: a slow fade (none under reduced motion), and you open your eyes on +to+. */
  private timeTravel(to: string, sleep: string | null = null): void {
    if (this.leaving) return;
    this.leaving = true;
    this.fade(true, () => window.location.assign(`${this.config.spaceUrl}/maps/${encodeURIComponent(to)}?${sleep ? `sleep=${encodeURIComponent(sleep)}` : `from=${encodeURIComponent(this.config.mapSlug)}`}`));
  }

  /** Aboard the underground train: its own page (pali/ride/RideGame). */
  private board(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.announcer.say("All aboard!");
    this.fade(true, () => window.location.assign(`${this.config.spaceUrl}/ride`));
  }

  /** You ate +item+: it's gone, and your hearts are full. */
  private ate(item: Item): void {
    const at = this.bag.findIndex((i) => i.key === item.key);
    this.bag = this.bag.filter((i) => i.key !== item.key);
    this.dream?.fed();
    this.renderBag();
    void this.fanfares.play(smallFanfare(this.config.languages[0]));
    this.showNote([`You eat the ${item.name}.`, "Delicious! Your hearts are full."], [item.picture]);
    if (!this.character.dialog.open) return;
    const buttons = [...this.root.querySelectorAll<HTMLElement>(".pl-bag button")]; // the one you pressed is gone
    (buttons[Math.min(at, buttons.length - 1)] ?? this.root.querySelector<HTMLElement>("#pl-tab-bag"))?.focus();
  }

  /** You gave +item+ to +someone+, as a present. */
  private gave(item: Item, someone: string): void {
    this.bag = this.bag.filter((i) => i.key !== item.key);
    this.renderBag();
    const words = [`You give ${someone} ${itemPhrase(item)}.`];
    if (this.talk.isOpen) this.talk.note(words, [item.picture]);
    else this.showNote(words, [item.picture]);
  }

  /** Fades the world to light (+out+) and then calls +done+, or back in from light; at once under reduced motion. */
  private fade(out: boolean, done: () => void = () => {}): void {
    const veil = document.createElement("div");
    veil.className = "pl-fade";
    veil.setAttribute("aria-hidden", "true");
    veil.style.opacity = out ? "0" : "1";
    this.root.append(veil);
    if (this.reducedMotion.matches) {
      if (out) return done();
      return veil.remove();
    }
    requestAnimationFrame(() => requestAnimationFrame(() => (veil.style.opacity = out ? "1" : "0")));
    window.setTimeout(() => (out ? done() : veil.remove()), FADE_MS);
  }

  /** Push-to-talk, where the server listens and the browser can record. */
  private ears(source: string): Ears | null {
    const hearing = this.config.hearing;
    if (!hearing || typeof MediaRecorder === "undefined" || !navigator.mediaDevices) return null;
    const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? "";
    return new Ears({ ...hearing, csrf }, { source, language: this.config.languages[0] });
  }

  /** A quest step finished (or something taken): the bag changes, and you're told (in the conversation, if it's open). */
  private questStep(outcome: QuestOutcome): void {
    this.bag = bagAfter(this.bag, outcome);
    this.coins += outcome.coins;
    if (outcome.fed) this.dream?.fed();
    if (this.map.era === "dream" && !outcome.by) { // you took it: it's gone from the map for good
      for (const source of this.sources.filter((s) => !s.plenty && outcome.given.some((i) => i.key === s.item))) this.took(source.x, source.z);
    }
    this.renderBag();
    this.syncFollower();
    const npc = outcome.by ? this.npcs.get(outcome.by)?.npc : undefined;
    const by = npc ? this.plainNameOf(npc) : null;
    const sentences = outcomeWords(outcome, by);
    const pictures = [...outcome.taken, ...outcome.given].map((i) => i.picture);
    const next = parseNext(outcome.next); // not the journal's: that may not have come yet
    if (outcome.done && outcome.name) sentences.push(celebrated(outcome.name, outcome.trophies, outcome.coins));
    else if (outcome.progress && !outcome.done) sentences.push(stepWords(outcome.progress, next));
    else if (sentences.length === 0) sentences.push("Well done!");
    if (this.talk.isOpen) this.talk.note(sentences, pictures);
    else this.showNote(sentences, pictures);
    const language = this.config.languages[0];
    void this.fanfares.play(isGreat(outcome) ? fanfare(language) : smallFanfare(language)); // in its music
    if (outcome.done && outcome.name) return this.celebrate(outcome.name, outcome);
    if (!outcome.progress || outcome.done) return;
    const upcoming = next ? [...next.people.map((p) => `characters/previews/${p.id}.png`), ...next.things.map((t) => t.picture)] : [];
    this.quests.step(outcome.progress, upcoming.slice(0, 4), next?.hint ? inBoth(next.words, next.hint, langOf(this.config.languages[0], this.writing)) : []);
  }

  /** The Character Screen and the HUD's hint, and the button that opens it. */
  private openCharacterScreen(): void {
    const language = this.config.languages[0];
    const dialog = this.root.querySelector<HTMLDialogElement>("#pl-character")!;
    this.character = new CharacterDialog(dialog, this.studio, `characters/${this.characterModel(this.config.player.character)}`);
    dialog.addEventListener("close", () => this.view.canvas.focus({ preventScroll: true }));
    this.questList = new QuestList(dialog.querySelector<HTMLElement>("#pl-character-quests")!, this.config.assetsUrl, language,
      new WordGloss("pl-quest-gloss", () => this.writing, (code, lemma) => this.performAction("glossed", { language: code, lemma })));
    const wonders = dialog.querySelector<HTMLElement>("#pl-character-merveilles");
    if (wonders) {
      this.merveilles = new MerveillesTab(wonders, this.studio, this.config.assetsUrl, this.voice.canSpeak("fr") ? (text) => void this.voice.speak({ text, code: "fr" }, null, { slow: true }) : null);
      this.merveilles.onFollow = (key) => this.performAction("follow", { merveille: key });
      this.merveilles.show(this.config.merveilles, this.companionKey);
      this.character.onShow = (panel) => panel === wonders.id && this.merveilles?.resume();
    }
    const open = (tab: CharacterTab) => this.character.open(tab);
    this.root.querySelector("[data-testid=character-button]")?.addEventListener("click", () => open("character"));
    this.hint = new NextHint(this.root.querySelector<HTMLElement>(".pl-hud--top-left")!, this.config.assetsUrl, langOf(language, this.writing), () => open("quests"));
  }

  /** Where you are with every quest now: the list, the hint, the marks over people's heads, and who's come along. */
  private keepJournal(journal: Journal): void {
    this.journal = journal;
    this.questList.show(journal, this.writing);
    this.hint.show(journal.up);
    this.talk.holds(journal.cards);
    this.talk.wants(journal.quests.flatMap((q) => q.next?.things.map((t) => t.key) ?? []));
    this.syncEscorts();
    for (const [id, { figure }] of this.npcs) figure.setMark(journal.marks[id]);
  }

  /** Whoever you're bringing along follows you, and isn't where they were; once brought home, they stay there. */
  private syncEscorts(): void {
    for (const escort of this.journal.escorts.filter((e) => e.era === this.map.era)) {
      const { npc: id, x, z } = escort.usable;
      const home = this.npcs.get(id);
      const settled = escort.state === "settled";
      if (home && !(settled && home.npc.x === x && home.npc.z === z)) {
        this.gone.add(`${home.npc.x},${home.npc.z}`);
        home.figure.dispose();
        this.npcs.delete(id);
        this.walk = this.walkable();
      }
      const follower = this.brought.get(id);
      if (!settled && !follower) {
        const along = new Follower(home?.figure.position ?? this.self.position, 0.75 * (1 + this.brought.size + (this.follower ? 1 : 0)));
        void along.load(this.library, escort.model);
        this.view.add(along.root);
        this.brought.set(id, along);
      }
      if (settled && escort.map === this.config.mapSlug && !this.npcs.has(id)) {
        this.usables = [...this.usables, ...parseUsables([escort.usable])];
        this.addNpc(escort.usable, escort.rot, follower?.position);
      }
      if (settled && follower) {
        follower.dispose();
        this.brought.delete(id);
      }
    }
    this.offerUsables();
  }

  /** A quest finished: its card, and you're glad. */
  private celebrate(name: string, { trophies, coins }: QuestOutcome): void {
    this.quests.show(name, trophies, coins);
    if (!this.reducedMotion.matches) this.self.gesture("emote-yes");
  }

  /** A note at the bottom of the screen for a few seconds, and said. */
  private showNote(sentences: readonly string[], pictures: readonly string[]): void {
    if (sentences.length === 0) return;
    this.note.replaceChildren(...pictures.map((src) => {
      const img = document.createElement("img");
      img.src = `${this.config.assetsUrl}/${src}`;
      img.alt = "";
      img.width = img.height = 40;
      return img;
    }), Object.assign(document.createElement("span"), { textContent: sentences.join(" ") }));
    this.note.hidden = false;
    this.announcer.say(sentences.join(" "));
    window.clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => (this.note.hidden = true), NOTE_MS);
  }

  /** The Character Screen's bag: each thing's picture and its word in the languages spoken here (its English name for screen readers). */
  private renderBag(): void {
    const list = this.root.querySelector<HTMLElement>("[data-bag]");
    const empty = this.root.querySelector<HTMLElement>("[data-bag-empty]");
    if (!list) return;
    const holding = (document.activeElement as HTMLElement | null)?.dataset.hold; // drawn again under your finger
    list.replaceChildren(...this.bag.map((item) => {
      const li = document.createElement("li");
      li.className = "pl-bag__item";
      li.title = item.name;
      li.dataset.item = item.key;
      const img = document.createElement("img");
      img.src = `${this.config.assetsUrl}/${item.picture}`;
      img.alt = "";
      img.width = img.height = 40;
      li.append(img);
      this.config.languages.forEach((code, i) => {
        const word = catalogueWord(item.words, code, this.writing);
        if (!word) return;
        if (i > 0) li.append(" · ");
        const span = Object.assign(document.createElement("span"), { className: "pl-bag__word" });
        drawWritten(span, written(word, code, this.writing));
        li.append(span);
      });
      li.append(Object.assign(document.createElement("span"), { className: "mt-sr-only", textContent: ` (${item.name})` }));
      if (item.weapon && this.map.era === "dream") li.append(this.holdButton(item));
      if (item.eat && this.map.era === "dream") li.append(this.eatButton(item));
      return li;
    }));
    if (holding) list.querySelector<HTMLElement>(`[data-hold="${CSS.escape(holding)}"]`)?.focus();
    if (this.coins > 0) {
      const li = Object.assign(document.createElement("li"), { className: "pl-bag__item", title: "gold coins" });
      li.dataset.coins = String(this.coins);
      li.append(icon("coin", "pl-bag__coin"), Object.assign(document.createElement("span"), { className: "pl-bag__word", textContent: String(this.coins) }),
        Object.assign(document.createElement("span"), { className: "mt-sr-only", textContent: this.coins === 1 ? " gold coin" : " gold coins" }));
      list.prepend(li);
    }
    if (empty) empty.hidden = this.bag.length > 0 || this.coins > 0;
    this.spells?.setSpells(spellsIn(this.bag));
    this.talk.carries(this.map.era === "dream" ? this.bag.filter((i) => !i.spell && !i.weapon) : []);
    for (const button of this.root.querySelectorAll<HTMLElement>(".pl-portal")) {
      const gate = this.map.portals.find((p) => p.to === button.dataset.portal && p.needs.length > 0);
      if (gate) this.drawGate(button, gate);
    }
  }

  /** A weapon's button in the bag: in your hand, or not. With none chosen, you fight with the best you have. */
  private holdButton(item: Item): HTMLButtonElement {
    const held = this.wielding === item.key;
    const button = Object.assign(document.createElement("button"), { type: "button", className: "pl-icon-button pl-bag__hold", title: held ? "Dans ta main" : "Prendre en main" });
    button.lang = "fr";
    button.setAttribute("aria-label", `Se battre avec : ${item.words.fr ?? item.name}`);
    button.setAttribute("aria-description", `Fight with the ${item.name}`);
    button.setAttribute("aria-pressed", String(held));
    button.dataset.hold = item.key;
    button.append(icon("sword"));
    button.addEventListener("click", () => this.performAction("hold", { weapon: held ? null : item.key }));
    return button;
  }

  /** Something to eat: eaten, it's gone, and your hearts are full. */
  private eatButton(item: Item): HTMLButtonElement {
    const button = Object.assign(document.createElement("button"), { type: "button", className: "pl-button pl-bag__eat", title: `Eat the ${item.name}`, lang: "fr", textContent: "Manger" });
    button.setAttribute("aria-label", `Manger : ${item.words.fr ?? item.name}`);
    button.addEventListener("click", () => this.performAction("eat", { item: item.key }));
    return button;
  }

  /** The merveille you chose trails behind you, further back than whatever else does. */
  private syncCompanion(): void {
    this.companion?.dispose();
    this.companion = null;
    const chosen = merveille(this.companionKey);
    this.root.dataset.companion = chosen?.key ?? "";
    if (!chosen || this.map.era !== "dream") return;
    this.companion = new Follower(this.self.position, this.follower ? 1.5 : 0.9);
    void this.companion.load(this.library, modelOf(chosen));
    this.view.add(this.companion.root);
  }

  /** What you carry that follows you, follows you; and what you took isn't where you took it from. */
  private syncFollower(): void {
    const following = this.bag.find((i) => i.follows);
    if (following && !this.follower) {
      this.follower = new Follower(this.self.position);
      void this.follower.load(this.library, following.model);
      this.view.add(this.follower.root);
    } else if (!following && this.follower) {
      this.follower.dispose();
      this.follower = null;
    }
    for (const source of this.sources.filter((s) => !s.plenty)) this.view.setObjectShown(source.x, source.z, !this.had.has(`${source.x},${source.z}`) && !this.bag.some((i) => i.key === source.item));
  }

  /**
   * The canvas is one focusable "application" for screen readers (keys pass
   * straight through to walking), named after the map with how to move.
   */
  private describeCanvas(): void {
    const canvas = this.view.canvas;
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "application");
    canvas.setAttribute("aria-roledescription", "world");
    canvas.dataset.actionKeys = "";
    const keys = this.keyboard.letters ? "arrow keys or W A S D" : "arrow keys";
    const use = keyLabel("use", this.keyboard.letters);
    canvas.setAttribute("aria-label", `${this.config.mapName}. Use the ${keys} to walk, and ${use} to read signs, talk and meditate${this.map.era === "dream" ? `, and ${keyLabel("attack", this.keyboard.letters)} to fight` : ""}. The menu lists places to go and the words you know; Character shows what you carry and your quests.`);
  }

  /** Walks through a portal: the server places us at the portal's arrival point. */
  private travel(slug: string): void {
    if (this.leaving) return;
    this.leaving = true;
    const label = this.map.portals.find((p) => p.to === slug)?.label;
    if (label) this.announcer.say(`Going to ${label}…`);
    const at = cellHere(this.self.position);
    this.subscription.perform("move", { x: this.self.position.x, z: this.self.position.z, facing: this.facing });
    this.go(slug, { from: this.config.mapSlug, ...(this.map.barAt(at.x, at.z) === "mur" ? { by: "pole" } : {}) });
  }

  /** The page of another map, saying how you come to it. */
  private go(slug: string, how: Record<string, string>): void {
    this.leaving = true;
    const { x, z } = this.self.position;
    if (how.chez !== undefined) { // in at the castle's door
      this.subscription.perform("move", { x, z, facing: this.facing });
      how = { from: this.config.mapSlug, ...how };
    }
    window.location.assign(`${this.config.spaceUrl}/maps/${encodeURIComponent(slug)}?${new URLSearchParams(how)}`);
  }

  /** The people who live here (npc usables), standing where the map puts them, named in the chosen language and script. */
  private addNpcs(usables: unknown): void {
    if (!Array.isArray(usables)) return;
    for (const usable of usables) {
      const npc = npcOf(usable);
      if (npc) this.addNpc(usable, this.map.objects.find((o) => o.model === "npc" && o.x === npc.x && o.z === npc.z)?.rot ?? 0);
    }
  }

  /** Someone at their usable's cell; coming +from+ somewhere else, they walk there. */
  private addNpc(usable: unknown, rot: number, from?: Vec2): void {
    const npc = npcOf(usable);
    if (npc) {
      const at = from ?? npc;
      const name = this.talk.nameOf(npc);
      const figure = new Figure(name.text, { username: name.text, character: npc.id, x: at.x, z: at.z, facing: (rot * Math.PI) / 2 }, true);
      figure.setState(npc.x, npc.z, (rot * Math.PI) / 2);
      figure.setLabel(name.text, name.lang);
      void figure.load(this.library, `characters/npc/${npc.id}`);
      figure.root.visible = !this.expected.has(`${npc.x},${npc.z}`);
      this.view.add(figure.root);
      this.npcs.set(npc.id, { npc, figure });
    }
  }

  /** The action button (or a click) on someone: they turn to you, and the conversation opens. */
  private talkTo(usable: MapUsable): void {
    const found = [...this.npcs.values()].find(({ npc }) => npc.x === usable.x && npc.z === usable.z);
    if (!found) return;
    found.figure.faceTowards(this.self.position);
    this.talk.open(found.npc);
  }

  /** An NPC answered: they face you and act out their stage direction (only words under reduced motion). */
  private npcReplied(id: string, line: Line): void {
    const found = this.npcs.get(id);
    if (!found) return;
    found.figure.faceTowards(this.self.position);
    const clip = gestureClip(line.gesture);
    if (clip && !this.reducedMotion.matches) found.figure.gesture(clip);
  }

  /** The NPC's name for English sentences, in Latin letters. */
  private plainNameOf(npc: Npc): string {
    const { name, code } = nameIn(npc, this.config.languages[0]);
    return plainName(name, code);
  }

  /** The scripts were switched, or the player reads more Japanese than before: every word is drawn again. */
  private rewrite(change: Partial<Writing>): void {
    this.writing = { ...this.writing, ...change };
    this.talk.setWriting(this.writing);
    this.words.setWriting(this.writing);
    this.renderBag();
    this.questList.show(this.journal, this.writing);
    for (const { npc, figure } of this.npcs.values()) {
      const name = this.talk.nameOf(npc);
      figure.setLabel(name.text, name.lang);
    }
  }

  private addPortalLabels(): void {
    for (const label of this.portalLabels) this.view.remove(label);
    this.portalLabels = this.map.portals.filter((p) => !this.map.barAt(p.x, p.z) || this.gone.has(`${p.x},${p.z}`)).map((portal) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "pl-portal";
      button.dataset.portal = portal.to;
      if (this.map.place?.lang === "fr") button.lang = this.writing.french; // the place's own name
      button.textContent = `→ ${portal.label}`;
      button.title = `Walk to ${portal.label}`;
      if (portal.needs.length > 0) this.drawGate(button, portal);
      button.addEventListener("click", () => this.walkTo({ x: portal.x, z: portal.z }));
      return this.view.addLabel(button, { x: portal.x, z: portal.z });
    });
  }

  /** A gate's label: a padlock while you lack something it needs. */
  private drawGate(button: HTMLElement, gate: Portal): void {
    const missing = missingFor(gate, this.bag);
    button.classList.toggle("pl-portal--closed", missing.length > 0);
    button.textContent = `${missing.length > 0 ? "🔒" : "→"} ${gate.label}`;
    button.title = missing.length > 0 ? `${gate.label}: closed. You need ${missing.map(itemPhrase).join(" and ")}` : `Walk to ${gate.label}`;
    button.setAttribute("aria-label", button.title);
  }

  private listenForPointer(): void {
    this.view.canvas.addEventListener("pointermove", (e) => this.hover(e.clientX, e.clientY));
    this.view.canvas.addEventListener("pointerleave", () => this.highlight(null));
    this.view.canvas.addEventListener("click", (e) => {
      const player = this.playerAt(e.clientX, e.clientY);
      const action = player ? this.call.actionFor(player) : null;
      if (player && (action === "call" || action === "join")) {
        this.call.activate(player);
        return;
      }
      const at = this.view.groundAt(e.clientX, e.clientY);
      if (!at) return;
      const npc = this.npcAt(e.clientX, e.clientY)?.npc;
      const usable = npc ? this.actions.at(npc.x, npc.z) : this.actions.at(Math.round(at.x), Math.round(at.z));
      if (usable && inReach(this.self.position, usable)) {
        this.path = PathFollower.idle;
        this.faceTowards(usable);
        this.actions.useAt(usable);
        return;
      }
      if (!npc && this.castle?.tooHigh({ x: Math.round(at.x), z: Math.round(at.z) })) this.showNote(["That's too high to reach from down here. Is there a way up?"], []);
      this.walkTo(npc ?? at);
      this.pendingUse = usable ?? null;
    });
    this.view.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.view.zoomBy(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
  }

  /** Click-to-move: a path around walls and through doors (or as close as you can get). */
  private walkTo(target: Vec2): void {
    this.pendingUse = null;
    this.onward = null;
    if (this.castle?.hopDown(target, (cell) => this.walk.canOccupy(cell.x, cell.z))) {
      this.onward = target;
      return;
    }
    this.path = PathFollower.along(findPath(this.walk, this.self.position, target));
  }

  /** The other player nearest a screen point, if close enough on the ground. */
  private playerAt(clientX: number, clientY: number): string | null {
    const at = this.view.groundAt(clientX, clientY);
    const hit = at ? nearest(this.figures.values(), at) : null;
    return hit ? hit.username : null;
  }

  /** Whoever lives here and is under a screen point: anywhere on their body, with room round it for a finger (core/Pointing). */
  private npcAt(clientX: number, clientY: number): { npc: Npc; figure: Figure } | null {
    return pointedAt([...this.npcs.values()].filter(({ figure }) => figure.root.visible).map((who) => {
      const { x, z } = who.figure.position;
      return { who, seen: { feet: this.view.screenAt(x, 0, z), top: this.view.screenAt(x, who.figure.height, z) } };
    }), clientX, clientY);
  }

  private hover(clientX: number, clientY: number): void {
    const player = this.playerAt(clientX, clientY);
    const action = player ? this.call.actionFor(player) : null;
    if (player && (action === "call" || action === "join")) return this.highlight(this.figures.get(player.toLowerCase()) ?? null);
    this.highlight(this.npcAt(clientX, clientY)?.figure ?? null);
  }

  private highlight(figure: Figure | null): void {
    if (figure === this.hovered) return;
    this.hovered?.setHighlighted(false);
    figure?.setHighlighted(true);
    this.hovered = figure;
    this.view.canvas.style.cursor = figure ? "pointer" : "";
  }

  private positionOf(username: string): Vec2 | null {
    if (this.isSelf(username)) return this.self.position;
    return this.figures.get(username.toLowerCase())?.position ?? null;
  }

  private isSelf(username: string): boolean {
    return username.toLowerCase() === this.config.username.toLowerCase();
  }

  /** The map or space closed, or we may no longer be here: back to the space's front door. */
  private leave(words: string): void {
    if (this.leaving) return;
    this.leaving = true;
    this.announcer.say(words);
    window.location.assign(this.config.spaceUrl);
  }

  private evicted(): void {
    this.cable.close();
    this.media.stop();
    this.showMessage(`Someone else is using the name ${this.config.username} now.`);
  }

  private showMessage(text: string): void {
    const link = document.createElement("a");
    link.href = "/worlds";
    link.textContent = "Back to Mingle Town";
    const p = document.createElement("p");
    p.textContent = text;
    this.overlay.replaceChildren(p, link);
    this.overlay.hidden = false;
  }

  private showOverlay(text: string): void {
    this.overlay.textContent = text;
    this.overlay.hidden = false;
  }

  private hideOverlay(): void {
    this.overlay.hidden = true;
  }
}
