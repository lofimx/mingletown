import { CableClient, type Subscription } from "../framework/cable/CableClient";
import { ActionButton } from "../framework/grid/ActionButton";
import { arrowAt, flight, type Flight } from "../framework/grid/Arrows";
import { FightControls } from "../framework/grid/FightControls";
import { parseUsables, type MapUsable } from "../framework/grid/Usables";
import type { Weapon } from "../framework/grid/Weapons";
import { ChatAlerts } from "../framework/chat/ChatAlerts";
import { ChatPanel } from "../framework/chat/ChatPanel";
import { MAX_FRAME } from "../framework/grid/Movement";
import { MoveReporter } from "../framework/grid/MoveReporter";
import { PortalWatch } from "../framework/grid/PortalWatch";
import { Roster } from "../framework/grid/Roster";
import { cellOf, type PlayerState, type Vec2 } from "../framework/grid/types";
import { keyLabel } from "../framework/input/ActionKeys";
import { KeyboardInput } from "../framework/input/KeyboardInput";
import { DevicePreferences } from "../framework/media/DevicePreferences";
import { LocalMedia } from "../framework/media/LocalMedia";
import { MediaGate } from "../framework/media/MediaGate";
import { SpeakerOutput } from "../framework/media/SpeakerOutput";
import { Announcer } from "../framework/ui/Announcer";
import { ConnectionNotice } from "../framework/ui/ConnectionNotice";
import { Inventory } from "../framework/ui/Inventory";
import { Shop } from "../framework/ui/Shop";
import { SignDialog } from "../framework/ui/SignDialog";
import { listOf } from "../framework/ui/lists";
import type { RosterPanel } from "../framework/ui/RosterPanel";
import { CallSession, type VideoMode } from "../framework/video/CallSession";
import { Graphics, pictureImage } from "./core/Graphics";
import { Level } from "./core/Level";
import { Motion, RADIUS, TIC, type Body, type Obstacle, type Steer } from "./core/Motion";
import { SectorShapes } from "./core/SectorShapes";
import { Specials } from "./core/Specials";
import { SpriteFrames } from "./core/SpriteFrames";
import { Units } from "./core/Units";
import { Wad } from "./core/Wad";
import { facingTowards, whatsHere } from "./core/WhatsHere";
import { View, type Billboard } from "./render/View";

/** A thing Mingle Town knows (Doom::Things#as_wire). */
export interface ThingKind {
  readonly type: number;
  readonly name: string;
  readonly use?: string;
  readonly weapon?: string;
  readonly sprite: string;
  readonly character?: string;
  readonly radius?: number;
}

export interface GameConfig {
  readonly username: string;
  readonly mapId: number;
  readonly mapSlug: string;
  readonly mapName: string;
  readonly mapUrl: string;
  /** The space's front door: /doom/spaces/<slug>. Its maps live under it. */
  readonly spaceUrl: string;
  readonly spaceName: string;
  readonly videoMode: VideoMode;
  readonly combat: boolean;
  readonly assetsUrl: string;
  readonly player: PlayerState;
  /** Character id => its colours (green index => index), from Doom::Character.translations. */
  readonly characters: Readonly<Record<string, Readonly<Record<string, number>>>>;
  readonly things: readonly ThingKind[];
  readonly weapons: readonly Weapon[];
  readonly inventory: readonly string[];
  readonly moderator: boolean;
}

interface MapJson {
  readonly name: string;
  readonly video_mode: string;
  readonly wad_url: string | null;
  readonly map_data: {
    readonly wad_id: number;
    readonly lump: string;
    readonly origin: { readonly x: number; readonly y: number };
    readonly spawn: { readonly x: number; readonly z: number; readonly facing: number };
    readonly portals: readonly { readonly x: number; readonly z: number; readonly to: string; readonly label: string }[];
    readonly usables: unknown;
  };
}

interface Remote {
  /** Where they're drawn (map units), gliding towards where they are. */
  x: number;
  y: number;
  movedAt: number;
}

const HEARTBEAT_MS = 15_000;
const STOPPED_AFTER_MS = 250;
const SHOT_MS = 300; // the attack frame after shooting
const MOUSE_TURN = 0.0035; // radians a pixel
const TOUCH_TURN = 0.008;
const TOUCH_WALK = 50; // pixels of drag for full speed
const GLIDE = 12; // how quickly others catch up with where they are (per second)
const PLAYER_STARTS = new Set([1, 2, 3, 4, 11]);
/** What you see of each weapon you hold (its HUD sprite). */
const HUD: Readonly<Record<string, string>> = {
  foam_dart: "PISGA0", chainsaw: "SAWGC0", shotgun: "SHTGA0", double_shotgun: "SHT2A0", chaingun: "CHGGA0",
  rocket_launcher: "MISGA0", plasma_rifle: "PLSGA0", energy_cannon: "BFGGA0",
};

/**
 * Imperative shell for the Doom world: loads the WADs, then wires the cable,
 * keyboard, mouse and touch, the three.js view, chat and calls to the pure
 * core (Level, Motion, Specials) and the framework's grid rules (roster,
 * reach, portals, fights), which see the map as cells (Units).
 */
export class DoomGame {
  private readonly keyboard = new KeyboardInput();
  private readonly cable = new CableClient();
  private readonly prefs = new DevicePreferences();
  private readonly media = new LocalMedia(this.prefs);
  private readonly speaker = new SpeakerOutput();
  private readonly announcer: Announcer;
  private readonly reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  private readonly remotes = new Map<string, Remote>();
  private readonly kinds: ReadonlyMap<number, ThingKind>;
  private translations = new Map<string, Map<number, number>>();
  private json!: MapJson;
  private units!: Units;
  private level!: Level;
  private shapes!: SectorShapes;
  private specials!: Specials;
  private motion!: Motion;
  private frames!: SpriteFrames;
  private graphics!: Graphics;
  private view!: View;
  private body!: Body;
  private subscription!: Subscription;
  private call!: CallSession;
  private chat!: ChatPanel;
  private actions!: ActionButton;
  private signs!: SignDialog;
  private fights!: FightControls;
  private connection!: ConnectionNotice;
  private inventory!: Inventory;
  private shop!: Shop;
  private roster = Roster.empty();
  private rosterLoaded = false;
  private reporter = MoveReporter.start();
  private portals!: PortalWatch;
  private things: Billboard[] = [];
  private obstacles: Obstacle[] = [];
  private shots: { flight: Flight; at: number }[] = [];
  private readonly shotAt = new Map<string, number>();
  private strafing = false;
  private mouseTurn = 0;
  private touch: { id: number; x: number; y: number; lastX: number } | null = null;
  private touchForward = 0;
  /** Touch pad buttons held ("up", "down", "left", "right"). */
  private readonly pad = new Set<string>();
  private leaving = false;
  private lastFrame = 0;
  private ticLeft = 0;

  constructor(
    private readonly root: HTMLElement,
    private config: GameConfig,
    private readonly rosterPanel: RosterPanel,
    private readonly overlay: HTMLElement,
  ) {
    this.speaker.follow(this.media);
    this.announcer = new Announcer(root);
    this.kinds = new Map(config.things.map((t) => [t.type, t]));
    for (const [id, ramp] of Object.entries(config.characters)) {
      this.translations.set(id, new Map(Object.entries(ramp).map(([from, to]) => [Number(from), to])));
    }
  }

  async start(): Promise<void> {
    this.showOverlay(`Loading ${this.config.mapName}…`);
    this.json = await (await fetch(this.config.mapUrl, { headers: { Accept: "application/json" } })).json();
    const urls = [`${this.config.assetsUrl}/freedoom.wad`, `${this.config.assetsUrl}/office.wad`, this.json.wad_url];
    const wads = await Promise.all(urls.filter((u): u is string => !!u).map(async (url) => Wad.parse(await (await fetch(url)).arrayBuffer())));
    this.graphics = new Graphics(wads);
    this.frames = new SpriteFrames(this.graphics.spriteNames());
    this.buildLevel(wads[wads.length - 1]);

    this.actions = new ActionButton(this.root, this.announcer, (action, data) => this.performAction(action, data), () => this.keyboard.letters);
    this.actions.setUsables(parseUsables(this.json.map_data.usables));
    this.actions.onFound = (_usable, found) => { if (found.weapon && found.kept) this.inventory.add(found.weapon); };
    this.actions.onTalk = (npc) => this.talkTo(npc);
    this.signs = new SignDialog(this.root, "dm", (action, data) => this.performAction(action, data), this.announcer);
    this.fights = new FightControls(this.root, this.announcer, (action, data) => this.performAction(action, data),
      this.config.username, this.config.combat, this.config.player.fighting === true);
    this.fights.listenForRightClick(this.view.canvas);
    const picture = (w: Weapon) => {
      const img = document.createElement("img");
      img.alt = "";
      img.src = `${this.config.assetsUrl}/weapons/${w.kind}.png`;
      return img;
    };
    this.inventory = new Inventory(this.root, "dm", {
      weapons: this.config.weapons, owned: this.config.inventory, holding: this.config.player.weapon ?? null,
      picture, perform: (action, data) => this.performAction(action, data), announcer: this.announcer, moderator: this.config.moderator,
    });
    this.shop = new Shop(this.root, "dm", {
      weapons: this.config.weapons, picture, perform: (action, data) => this.performAction(action, data),
      announcer: this.announcer, onBought: (kind) => this.inventory.add(kind),
    });
    this.rosterPanel.showFighters = this.config.combat;
    this.fights.onSwing = (username) => this.shotAt.set(username.toLowerCase(), performance.now());
    this.fights.onShoot = (username, target, hit) => this.shoot(username, target, hit);
    this.fights.holding = () => this.inventory.holding;
    this.fights.onStruck = (username, hearts, refillAt) => {
      const p = this.roster.get(username);
      if (p) this.setRoster(this.roster.with({ ...p, hearts, refill_at: refillAt }));
    };
    this.fights.onKnockedOut = (username, x, z) => this.knockedOut(username, { x, z });
    this.keyboard.onAction = (action) => {
      if (action === "use") this.use();
      else this.fights.attack();
    };

    const start = this.units.mapUnits({ x: this.config.player.x, z: this.config.player.z });
    this.body = this.motion.standAt(start.x, start.y, Units.angle(this.config.player.facing));
    if (!this.motion.room(start.x, start.y)) this.goToSpawn();
    this.portals = PortalWatch.at(this.cell());
    this.root.dataset.selfCell = cellOf(this.cell());
    this.describeCanvas();
    this.renderWhatsHere();
    this.draw(0);
    this.hideOverlay();
    this.view.canvas.focus({ preventScroll: true });

    this.listenForPointer();
    this.listenForStrafe();
    this.listenForPad();
    this.connect();
    this.root.dataset.ready = "true";
    requestAnimationFrame((t) => this.frame(t));
  }

  /** The level, its shapes and moving parts, the view, and the things on it. */
  private buildLevel(wad: Wad): void {
    this.level = Level.parse(wad.map(this.json.map_data.lump));
    this.units = new Units(this.json.map_data.origin.x, this.json.map_data.origin.y);
    this.shapes = new SectorShapes(this.level);
    this.specials = new Specials(this.level);
    this.motion = new Motion(this.level, this.shapes, this.specials);
    this.view = new View(this.root, this.graphics, this.level, this.shapes, this.specials);
    this.view.canvas.dataset.testid = "world";
    this.things = [];
    this.obstacles = [];
    this.level.things.forEach((thing, i) => {
      const kind = this.kinds.get(thing.type);
      if (!kind || PLAYER_STARTS.has(thing.type)) return;
      const sector = this.shapes.sectorAt(thing.x, thing.y);
      const z = sector >= 0 ? this.specials.floor[sector] : 0;
      const angle = (thing.angle * Math.PI) / 180;
      const view = this.frames.pick(kind.sprite, "A", 0, angle);
      if (!view) return;
      this.things.push({
        key: `thing:${i}`, x: thing.x, y: thing.y, z, lump: view.lump, flip: view.flip,
        ...(kind.character ? this.colours(kind.character) : {}),
      });
      if (kind.radius) this.obstacles.push({ x: thing.x, y: thing.y, radius: kind.radius });
    });
    this.thingAngles = new Map(this.level.things.map((t, i) => [`thing:${i}`, (t.angle * Math.PI) / 180]));
  }

  private thingAngles = new Map<string, number>();

  private colours(character: string): Pick<Billboard, "translation" | "translationKey"> {
    return { translation: this.translations.get(character), translationKey: character };
  }

  private connect(): void {
    this.cable.onUnauthorized = () => this.evicted();
    this.connection = new ConnectionNotice(this.root, this.announcer);
    this.connection.set(false);
    this.cable.onStatus = (open) => this.connection.set(open);
    this.subscription = this.cable.subscribe(
      { channel: "Doom::MapChannel", map_id: this.config.mapId },
      {
        received: (msg) => this.receive(msg),
        rejected: () => this.showMessage(`Couldn't join ${this.config.mapName}. It may be full.`),
      },
    );
    this.call = new CallSession(
      this.root, this.config.username, this.config.videoMode, this.media, this.speaker,
      (action, data) => this.subscription.perform(action, data),
      (username) => this.avatarFor(username),
      new MediaGate(this.root, this.media, this.speaker, this.prefs),
    );
    this.chat = new ChatPanel(this.root, this.root.querySelector<HTMLElement>(".dm-hud--top-right")!,
      { username: this.config.username, mapId: this.config.mapId, channel: "Doom::ChatChannel", namesUrl: "/doom/names" },
      this.cable, new ChatAlerts(this.speaker, "Doom"));
    this.call.onChange = () => {
      this.renderRoster();
      this.chat.setCallThread(this.call.callThread());
    };
    this.call.announce = (text) => this.announcer.say(text);
    this.rosterPanel.onAction = (username) => this.call.activate(username);
    this.bindPlaces();
    this.cable.connect();
    window.addEventListener("pagehide", () => {
      this.media.stop();
      this.cable.close();
    });
    window.setInterval(() => this.subscription.perform("heartbeat"), HEARTBEAT_MS);
  }

  private receive(msg: Record<string, unknown>): void {
    if (this.actions.receive(msg) || this.signs.receive(msg) || this.fights.receive(msg) || this.shop.receive(msg) || this.inventory.receive(msg)) return;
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
      case "wielded": {
        const username = msg.username as string;
        const weapon = (msg.weapon as string | null) ?? undefined;
        if (this.isSelf(username)) this.inventory.held(weapon ?? null);
        const p = this.roster.get(username);
        if (p) this.setRoster(this.roster.with({ ...p, weapon }));
        break;
      }
      case "player_moved":
        if (!this.isSelf(msg.username as string)) {
          this.setRoster(this.roster.moved(msg.username as string, msg.x as number, msg.z as number, msg.facing as number));
          const remote = this.remotes.get((msg.username as string).toLowerCase());
          if (remote) remote.movedAt = performance.now();
        }
        break;
      case "evicted":
        this.evicted();
        return;
      case "map_updated":
        void this.reloadMap();
        return;
      case "map_deleted":
        this.mapClosed();
        return;
      case "space_closed":
        this.leaveSpace();
        return;
    }
    this.call.receive(msg);
  }

  private setRoster(next: Roster): void {
    const membershipChanged = next.size !== this.roster.size || next.players().some((p) => !this.roster.has(p.username));
    if (membershipChanged) this.announceRoster(next);
    this.roster = next;
    this.renderRoster();
    for (const p of next.players()) {
      const key = p.username.toLowerCase();
      if (!this.isSelf(p.username) && !this.remotes.has(key)) {
        const at = this.units.mapUnits(p);
        this.remotes.set(key, { x: at.x, y: at.y, movedAt: 0 });
      }
    }
    for (const key of this.remotes.keys()) if (!next.has(key)) this.remotes.delete(key);
    if (membershipChanged) this.call.rosterChanged(next);
    this.renderWhatsHere();
  }

  private renderRoster(): void {
    this.rosterPanel.render(this.roster.players(), this.config.username, (u) => this.call?.actionFor(u) ?? null);
  }

  private announceRoster(next: Roster): void {
    const others = (r: Roster) => r.players().map((p) => p.username).filter((u) => !this.isSelf(u));
    const map = this.config.mapName;
    if (!this.rosterLoaded) {
      this.rosterLoaded = true;
      const names = others(next);
      this.announcer.say(names.length ? `You're in ${map} with ${listOf(names)}.` : `You're in ${map}. Nobody else is here yet.`);
      return;
    }
    const { joined, left } = this.roster.changesTo(next);
    for (const name of joined.filter((u) => !this.isSelf(u))) this.announcer.say(`${name} joined ${map}.`);
    for (const name of left.filter((u) => !this.isSelf(u))) this.announcer.say(`${name} left ${map}.`);
  }

  private frame(now: number): void {
    const dt = this.lastFrame ? Math.min(MAX_FRAME, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now;
    if (!this.leaving) this.moveSelf(dt, now);
    for (const [key, remote] of this.remotes) {
      const p = this.roster.get(key);
      if (!p) continue;
      const to = this.units.mapUnits(p);
      const t = Math.min(1, dt * GLIDE);
      remote.x += (to.x - remote.x) * t;
      remote.y += (to.y - remote.y) * t;
    }
    this.call.tick(this.cell(), this.roster);
    this.fights.update(this.roster.get(this.config.username));
    this.draw(now);
    requestAnimationFrame((t) => this.frame(t));
  }

  /** Runs Doom's tics for the time that passed: steering, doors and lifts, walking. */
  private moveSelf(dt: number, now: number): void {
    const held = this.keyboard.keys;
    const keys = { up: held.up || this.pad.has("up"), down: held.down || this.pad.has("down"),
      left: held.left || this.pad.has("left"), right: held.right || this.pad.has("right") };
    const turnKeys = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    const steer: Steer = {
      forward: Math.max(-1, Math.min(1, (keys.up ? 1 : 0) - (keys.down ? 1 : 0) + this.touchForward)),
      strafe: this.strafing ? -turnKeys : 0,
      turn: this.strafing ? 0 : turnKeys,
    };
    const before = this.body;
    this.body = { ...this.body, angle: this.body.angle - this.mouseTurn };
    this.mouseTurn = 0;
    this.ticLeft += dt;
    while (this.ticLeft >= TIC) {
      this.ticLeft -= TIC;
      const touching = this.motion.touching(this.body.x, this.body.y);
      this.specials.tick((sector) => touching.has(sector));
      const from = this.body;
      this.body = this.motion.tic(this.body, steer, this.othersAndThings());
      this.specials.walked(from.x, from.y, this.body.x, this.body.y);
    }
    if (this.body === before) return;

    const cell = this.cell();
    const facing = Units.facing(this.body.angle);
    const [reporter, report] = this.reporter.observe(cell, facing, now);
    this.reporter = reporter;
    if (report) {
      this.subscription.perform("move", { ...report });
      this.root.dataset.selfCell = cellOf(report);
      this.setRoster(this.roster.moved(this.config.username, report.x, report.z, report.facing));
    }
    this.actions.update(cell, facing);
    const [watch, portal] = this.portals.observe(cell, this.portalMap());
    this.portals = watch;
    if (portal) this.travel(portal.to);
  }

  private othersAndThings(): Obstacle[] {
    return [...this.obstacles, ...[...this.remotes.values()].map((r) => ({ x: r.x, y: r.y, radius: RADIUS }))];
  }

  private portalMap() {
    const portals = this.json.map_data.portals;
    return { portalAt: (x: number, z: number) => portals.find((p) => p.x === x && p.z === z) };
  }

  private draw(now: number): void {
    const billboards: Billboard[] = [];
    const eye = this.body;
    for (const thing of this.things) {
      const angle = this.thingAngles.get(thing.key) ?? 0;
      const kind = this.kindOf(thing.key);
      if (kind?.sprite === "PLAY") {
        const view = this.frames.pick("PLAY", "A", Math.atan2(thing.y - eye.y, thing.x - eye.x), angle);
        if (view) billboards.push({ ...thing, lump: view.lump, flip: view.flip });
      } else billboards.push(thing);
    }
    for (const p of this.roster.players()) {
      if (this.isSelf(p.username)) continue;
      const remote = this.remotes.get(p.username.toLowerCase());
      if (!remote) continue;
      const moving = now - remote.movedAt < STOPPED_AFTER_MS && !this.reducedMotion.matches;
      const shooting = now - (this.shotAt.get(p.username.toLowerCase()) ?? -Infinity) < SHOT_MS;
      const frame = shooting ? "F" : moving ? "ABCD"[Math.floor(now / 150) % 4] : "A";
      const view = this.frames.pick("PLAY", frame, Math.atan2(remote.y - eye.y, remote.x - eye.x), Units.angle(p.facing));
      if (!view) continue;
      const sector = this.shapes.sectorAt(remote.x, remote.y);
      const action = this.call?.actionFor(p.username);
      billboards.push({
        key: `person:${p.username.toLowerCase()}`, x: remote.x, y: remote.y, z: sector >= 0 ? this.specials.floor[sector] : 0,
        lump: view.lump, flip: view.flip, ...this.colours(p.character), label: p.username,
        pickable: action === "call" || action === "join", video: this.videoOf(p.username),
      });
    }
    this.shots = this.shots.filter(({ flight: f, at }) => arrowAt(f, now - at, this.reducedMotion.matches));
    this.shots.forEach(({ flight: f, at }, i) => {
      const shown = arrowAt(f, now - at, this.reducedMotion.matches);
      if (!shown) return;
      const p = this.units.mapUnits(shown);
      const sector = this.shapes.sectorAt(p.x, p.y);
      billboards.push({ key: `shot:${at}:${i}`, x: p.x, y: p.y, z: (sector >= 0 ? this.specials.floor[sector] : 0) + 32 + shown.lift * 64,
        lump: shown.alpha < 1 ? "PUFFB0" : "PUFFA0", flip: false, opacity: shown.alpha });
    });
    this.view.holding(this.config.combat && this.inventory?.holding ? HUD[this.inventory.holding] ?? null : null);
    this.view.look(eye.x, eye.y, eye.z + eye.view, eye.angle);
    this.view.draw(billboards);
  }

  private kindOf(key: string): ThingKind | undefined {
    const i = Number(key.split(":")[1]);
    return this.kinds.get(this.level.things[i]?.type ?? -1);
  }

  /** Their camera's <video>, while it's on in a call with you. */
  private videoOf(username: string): HTMLVideoElement | null {
    const tile = [...this.root.querySelectorAll<HTMLElement>("[data-tile]")].find((t) => t.dataset.tile?.toLowerCase() === username.toLowerCase());
    return tile?.dataset.camera === "true" ? tile.querySelector("video") : null;
  }

  /** Space or X: a door or lift in front of you, else what the action button offers. */
  private use(): void {
    if (this.specials.use(this.body.x, this.body.y, this.body.angle)) {
      this.announcer.say("It opens.");
      return;
    }
    this.actions.use();
  }

  /** Someone shot: a foam dart flies from them to their target, or the way they face. */
  private shoot(username: string, target: string | null, hit: boolean): void {
    this.shotAt.set(username.toLowerCase(), performance.now());
    const from = this.cellOf(username);
    if (!from) return;
    const facing = this.isSelf(username) ? Units.facing(this.body.angle) : this.roster.get(username)?.facing ?? 0;
    this.shots.push({ flight: flight(from, facing, target ? this.cellOf(target) : null, hit), at: performance.now() });
  }

  /** A pretend video call with someone at a counter: their sprite, bobbing a little, and what they say. */
  private talkTo(npc: MapUsable): void {
    const thing = this.level.things.find((t) => this.kinds.get(t.type)?.name === npc.name);
    const kind = thing ? this.kinds.get(thing.type) : undefined;
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 120;
    const ctx = canvas.getContext("2d")!;
    const wall = this.graphics.texture("OWALL1");
    const picture = this.graphics.spritePicture("PLAYA1");
    const translation = kind?.character ? this.translations.get(kind.character) : undefined;
    const sprite = picture ? pictureImage(picture, this.graphics.colors, translation) : null;
    const spriteCanvas = document.createElement("canvas");
    if (sprite) {
      spriteCanvas.width = sprite.width;
      spriteCanvas.height = sprite.height;
      spriteCanvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(sprite.rgba), sprite.width, sprite.height), 0, 0);
    }
    const wallCanvas = document.createElement("canvas");
    if (wall) {
      wallCanvas.width = wall.width;
      wallCanvas.height = wall.height;
      wallCanvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(wall.rgba), wall.width, wall.height), 0, 0);
    }
    const paint = () => {
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#3a3530";
      ctx.fillRect(0, 0, 160, 120);
      if (wall) for (let x = 0; x < 160; x += 128) ctx.drawImage(wallCanvas, x, -40, 128, 256);
      const bob = this.reducedMotion.matches ? 0 : Math.round(Math.sin(performance.now() / 600) * 2);
      if (sprite) ctx.drawImage(spriteCanvas, 80 - sprite.width, 120 - sprite.height * 2 + 20 + bob, sprite.width * 2, sprite.height * 2);
    };
    paint();
    const timer = window.setInterval(paint, 100);
    const stream = canvas.captureStream(10);
    this.call.onNpcEnded = () => window.clearInterval(timer);
    this.call.talkTo({ name: npc.name, stream, words: npc.text });
  }

  private performAction(action: string, data: Record<string, unknown>): void {
    if (!this.subscription || this.leaving) return;
    if (!this.connection.online) return this.connection.refuse();
    const at = this.cell();
    this.subscription.perform(action, { ...data, at: { x: at.x, z: at.z, facing: Units.facing(this.body.angle) } });
  }

  /** Where you are on the framework's grid. */
  private cell(): Vec2 {
    return this.units.cell(this.body.x, this.body.y);
  }

  private cellOf(username: string): Vec2 | null {
    if (this.isSelf(username)) return this.cell();
    const remote = this.remotes.get(username.toLowerCase());
    return remote ? this.units.cell(remote.x, remote.y) : null;
  }

  private goToSpawn(): void {
    const spawn = this.json.map_data.spawn;
    const at = this.units.mapUnits(spawn);
    this.body = this.motion.standAt(at.x, at.y, Units.angle(spawn.facing));
  }

  /** Knocked out: back to the spawn (the server has moved them already). */
  private knockedOut(username: string, at: Vec2): void {
    if (this.isSelf(username)) {
      const p = this.units.mapUnits(at);
      this.body = this.motion.standAt(p.x, p.y, this.body.angle);
      this.portals = PortalWatch.at(at);
      this.root.dataset.selfCell = cellOf(at);
      return;
    }
    const p = this.roster.get(username);
    if (p) this.setRoster(this.roster.moved(username, at.x, at.z, p.facing));
    const remote = this.remotes.get(username.toLowerCase());
    if (remote) Object.assign(remote, this.units.mapUnits(at)); // a knock-out is a jump, not a walk
  }

  private avatarFor(username: string): string | null {
    const character = this.isSelf(username) ? this.config.player.character : this.roster.get(username)?.character;
    return character ? `${this.config.assetsUrl}/characters/${character}.png` : null;
  }

  private bindPlaces(): void {
    this.root.querySelector("[data-places]")?.addEventListener("click", (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>("[data-portal-to]");
      if (!button) return;
      this.root.querySelector<HTMLElement>("#dm-menu")?.hidePopover();
      this.travel(button.dataset.portalTo!);
    });
  }

  private renderPlaces(): void {
    const list = this.root.querySelector<HTMLElement>("[data-places]");
    if (!list) return;
    list.replaceChildren(...this.json.map_data.portals.map((portal) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "dm-menu__item";
      button.dataset.portalTo = portal.to;
      button.append(icon("door"), Object.assign(document.createElement("span"), { textContent: `Go to ${portal.label}` }));
      const item = document.createElement("li");
      item.append(button);
      return item;
    }));
    const item = this.root.querySelector<HTMLElement>("[data-places-item]");
    if (item) item.hidden = this.json.map_data.portals.length === 0;
  }

  /**
   * "What's here": the things you can use and the people on this map, nearest
   * first, each said as where it is from you; choosing one turns you to face it.
   */
  private renderWhatsHere(): void {
    const list = this.root.querySelector<HTMLElement>("[data-whats-here]");
    if (!list || !this.actions) return;
    const here = this.cell();
    const things = [
      ...this.actions.all().map((u) => ({ name: u.name, at: { x: u.x, z: u.z } })),
      ...this.roster.players().filter((p) => !this.isSelf(p.username)).map((p) => ({ name: p.username, at: { x: p.x, z: p.z } })),
      ...this.json.map_data.portals.map((p) => ({ name: `The way to ${p.label}`, at: { x: p.x, z: p.z } })),
    ];
    const said = whatsHere(here, Units.facing(this.body.angle), things);
    list.replaceChildren(...(said.length ? said.map((thing) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "dm-menu__item";
      button.textContent = thing.words;
      button.addEventListener("click", () => {
        this.body = { ...this.body, angle: Units.angle(facingTowards(this.cell(), thing.at)) };
        this.root.querySelector<HTMLElement>("#dm-menu")?.hidePopover();
        this.announcer.say(`Facing ${thing.name}.`);
        this.view.canvas.focus();
      });
      const item = document.createElement("li");
      item.append(button);
      return item;
    }) : [Object.assign(document.createElement("li"), { textContent: "Nothing nearby.", className: "dm-hint" })]));
  }

  /**
   * A moderator saved this map: a new WAD or map, or a new video mode, needs
   * the page reloaded; otherwise its signs, portals and name change in place.
   */
  private async reloadMap(): Promise<void> {
    const response = await fetch(this.config.mapUrl, { headers: { Accept: "application/json" } });
    if (response.status === 404) return this.mapClosed();
    if (!response.ok) return;
    const json = (await response.json()) as MapJson;
    const before = this.json.map_data;
    if (json.video_mode !== this.config.videoMode || json.map_data.wad_id !== before.wad_id || json.map_data.lump !== before.lump) {
      window.location.reload();
      return;
    }
    this.json = json;
    this.actions.setUsables(parseUsables(json.map_data.usables));
    this.renderPlaces();
    this.renderWhatsHere();
    this.config = { ...this.config, mapName: json.name };
    for (const el of this.root.querySelectorAll("[data-map-name]")) el.textContent = json.name;
    this.describeCanvas();
    this.root.dataset.mapVersion = String(Number(this.root.dataset.mapVersion ?? 0) + 1);
    this.announcer.say(`${json.name} was just changed by a moderator.`);
  }

  private mapClosed(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.announcer.say(`${this.config.mapName} has been closed.`);
    window.location.assign(this.config.spaceUrl);
  }

  private leaveSpace(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.announcer.say(`You can't stay in ${this.config.spaceName} any more.`);
    window.location.assign(this.config.spaceUrl);
  }

  /** The view is one focusable "application" for screen readers (keys pass straight through), named after the map with how to move. */
  private describeCanvas(): void {
    const canvas = this.view.canvas;
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "application");
    canvas.setAttribute("aria-roledescription", "world");
    canvas.dataset.actionKeys = "";
    const use = keyLabel("use", this.keyboard.letters);
    const walk = this.keyboard.letters ? "up and down arrows (or W and S)" : "up and down arrows";
    const attack = this.config.combat && this.config.player.fighting ? ` ${keyLabel("attack", this.keyboard.letters)} or right-click to shoot.` : "";
    canvas.setAttribute("aria-label",
      `${this.config.mapName}, in first person. Walk with the ${walk}, turn with left and right (hold Shift to step sideways), ` +
      `and press ${use} to open doors and use things. The menu's What's here lists what's around you.${attack}`);
  }

  private travel(slug: string): void {
    if (this.leaving) return;
    this.leaving = true;
    const label = this.json.map_data.portals.find((p) => p.to === slug)?.label;
    if (label) this.announcer.say(`Going to ${label}…`);
    const at = this.cell();
    this.subscription.perform("move", { x: at.x, z: at.z, facing: Units.facing(this.body.angle) });
    window.location.assign(`${this.config.spaceUrl}/maps/${encodeURIComponent(slug)}?from=${encodeURIComponent(this.config.mapSlug)}`);
  }

  /**
   * Mouse: click someone to call them, or something in reach to use it;
   * otherwise the view takes the mouse to look around (Escape lets go), and
   * then clicking acts on what's in the middle. Touch: drag to walk and turn.
   */
  private listenForPointer(): void {
    const canvas = this.view.canvas;
    canvas.addEventListener("click", (e) => {
      const locked = document.pointerLockElement === canvas;
      const rect = canvas.getBoundingClientRect();
      const [x, y] = locked ? [rect.left + rect.width / 2, rect.top + rect.height / 2] : [e.clientX, e.clientY];
      const key = this.view.pick(x, y);
      if (key?.startsWith("person:")) {
        const name = this.roster.get(key.slice("person:".length))?.username;
        if (name) return this.call.activate(name);
      }
      if (locked) return this.use();
      if (e.detail > 0 && canvas.requestPointerLock && (e as PointerEvent).pointerType !== "touch") void canvas.requestPointerLock();
    });
    canvas.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement === canvas) this.mouseTurn += e.movementX * MOUSE_TURN;
      else canvas.style.cursor = this.view.pick(e.clientX, e.clientY)?.startsWith("person:") ? "pointer" : "";
    });
    canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch") return;
      this.touch = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX };
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!this.touch || e.pointerId !== this.touch.id) return;
      this.mouseTurn += (e.clientX - this.touch.lastX) * TOUCH_TURN;
      this.touch.lastX = e.clientX;
      this.touchForward = Math.max(-1, Math.min(1, (this.touch.y - e.clientY) / TOUCH_WALK));
    });
    const lift = (e: PointerEvent) => {
      if (!this.touch || e.pointerId !== this.touch.id) return;
      const tapped = Math.hypot(e.clientX - this.touch.x, e.clientY - this.touch.y) < 8;
      this.touch = null;
      this.touchForward = 0;
      if (tapped) {
        const key = this.view.pick(e.clientX, e.clientY);
        const name = key?.startsWith("person:") ? this.roster.get(key.slice("person:".length))?.username : undefined;
        if (name) this.call.activate(name);
        else this.use();
      }
    };
    canvas.addEventListener("pointerup", lift);
    canvas.addEventListener("pointercancel", lift);
    this.root.querySelector("[data-whats-here-button]")?.addEventListener("click", () => this.renderWhatsHere());
  }

  /** The touch pad: each button walks or turns while held. */
  private listenForPad(): void {
    for (const button of this.root.querySelectorAll<HTMLButtonElement>("[data-pad]")) {
      const dir = button.dataset.pad!;
      const press = (on: boolean) => {
        if (on) this.pad.add(dir);
        else this.pad.delete(dir);
        button.dataset.held = String(on);
      };
      button.addEventListener("pointerdown", (e) => {
        button.setPointerCapture(e.pointerId);
        press(true);
      });
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(type, () => press(false));
      button.addEventListener("contextmenu", (e) => e.preventDefault());
    }
  }

  /** Shift with left or right steps sideways instead of turning (Doom's strafe). */
  private listenForStrafe(): void {
    const set = (e: KeyboardEvent) => { this.strafing = e.shiftKey; };
    window.addEventListener("keydown", set);
    window.addEventListener("keyup", set);
    window.addEventListener("blur", () => { this.strafing = false; });
  }

  private isSelf(username: string): boolean {
    return username.toLowerCase() === this.config.username.toLowerCase();
  }

  private evicted(): void {
    this.leaving = true;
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

function icon(name: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "dm-icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#dm-icon-${name}`);
  svg.append(use);
  return svg;
}

