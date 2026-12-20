import { CableClient, type Subscription } from "../framework/cable/CableClient";
import { ActionButton } from "../framework/grid/ActionButton";
import { inReach } from "../framework/grid/ActionTarget";
import { arrowAt, flight, type Flight } from "../framework/grid/Arrows";
import { COIN_MS, coinRise } from "../framework/grid/CoinRise";
import { FightControls } from "../framework/grid/FightControls";
import { heartsShown } from "../framework/grid/Fights";
import { parseUsables, type MapUsable } from "../framework/grid/Usables";
import type { Weapon } from "../framework/grid/Weapons";
import { ChatAlerts } from "../framework/chat/ChatAlerts";
import { ChatPanel } from "../framework/chat/ChatPanel";
import { MAX_FRAME, WALK_SPEED, advance, facingFor } from "../framework/grid/Movement";
import { MoveReporter } from "../framework/grid/MoveReporter";
import { findPath } from "../framework/grid/Pathfinder";
import { PathFollower } from "../framework/grid/PathFollower";
import { nearest } from "../framework/grid/Picking";
import { PortalWatch } from "../framework/grid/PortalWatch";
import { Roster } from "../framework/grid/Roster";
import { cellOf, type PlayerState, type Vec2 } from "../framework/grid/types";
import { Walkability } from "../framework/grid/Walkability";
import { keyLabel } from "../framework/input/ActionKeys";
import { KeyboardInput } from "../framework/input/KeyboardInput";
import { DevicePreferences } from "../framework/media/DevicePreferences";
import { LocalMedia } from "../framework/media/LocalMedia";
import { PreJoin } from "../framework/media/PreJoin";
import { SpeakerOutput } from "../framework/media/SpeakerOutput";
import { Announcer } from "../framework/ui/Announcer";
import { ConnectionNotice } from "../framework/ui/ConnectionNotice";
import { Inventory } from "../framework/ui/Inventory";
import { Shop } from "../framework/ui/Shop";
import { SignDialog } from "../framework/ui/SignDialog";
import { listOf } from "../framework/ui/lists";
import type { RosterPanel } from "../framework/ui/RosterPanel";
import { CallSession, type VideoMode } from "../framework/video/CallSession";
import { Camera } from "./core/Camera";
import { glide } from "./core/Glide";
import { TILE_PX, TileMap, parseTile, sourceOf, type TileObject, type TileRef } from "./core/TileMap";
import { keysToDirection } from "./core/TopDown";
import { facesLeftAfter } from "../framework/grid/Facing";
import { TileView, loadSheets, type CallLine, type Figure, type Scene } from "./render/TileView";

export interface GameConfig {
  readonly username: string;
  readonly mapId: number;
  readonly mapSlug: string;
  readonly mapName: string;
  readonly mapUrl: string;
  /** The space's front door: /kenneytiny/spaces/<slug>. Its maps live under it. */
  readonly spaceUrl: string;
  readonly spaceName: string;
  readonly videoMode: VideoMode;
  /** The space allows combat (Space#combat?). */
  readonly combat: boolean;
  readonly assetsUrl: string;
  readonly player: PlayerState;
  /** Character id -> tile ("dungeon:84"), from Kenneytiny::Character::TILES. */
  readonly characters: Readonly<Record<string, string>>;
  /** Kenney Tiny's weapons, with their tiles (Framework::Weapons.for_page). */
  readonly weapons: readonly Weapon[];
  /** The weapon kinds you've kept. */
  readonly inventory: readonly string[];
  /** A moderator of this space (they may give themselves things). */
  readonly moderator: boolean;
}

const HEARTBEAT_MS = 15_000;
const HOP_MS = 140; // the walking hop's half-period
const STOPPED_AFTER_MS = 250; // a remote player with no news for this long is standing still
const LUNGE_MS = 220; // an attack's lunge toward where you face
const LUNGE = 0.3; // cells
const COIN: TileRef = { pack: "town", index: 93 };

interface Remote {
  shown: Vec2;
  movedAt: number;
}

/**
 * Imperative shell for the Kenney Tiny world: wires the cable, keyboard,
 * pointer, Canvas 2D view, chat and calls to the pure grid core (Roster,
 * Movement, Walkability, Pathfinder, MoveReporter, PortalWatch).
 */
export class KenneyTinyGame {
  private readonly keyboard = new KeyboardInput();
  private readonly cable = new CableClient();
  private readonly prefs = new DevicePreferences();
  private readonly media = new LocalMedia(this.prefs);
  private readonly speaker = new SpeakerOutput();
  private readonly announcer: Announcer;
  private readonly reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  private readonly remotes = new Map<string, Remote>();
  /** Tiles as data URLs ("pack:index" => url), for video tiles and the inventory. */
  private readonly tileImages = new Map<string, string>();
  private sheets!: ReadonlyMap<string, HTMLImageElement>;
  private view!: TileView;
  private map!: TileMap;
  private walk!: Walkability;
  private subscription!: Subscription;
  private call!: CallSession;
  private chat!: ChatPanel;
  private actions!: ActionButton;
  private signs!: SignDialog;
  private fights!: FightControls;
  private connection!: ConnectionNotice;
  private inventory!: Inventory;
  private shop!: Shop;
  /** When each player last swung (lowercase name => ms), for the lunge. */
  private readonly lunges = new Map<string, number>();
  /** Clicked a container or sign: use it on arrival. */
  private pendingUse: MapUsable | null = null;
  /** Coins and weapons you found, rising from their containers. */
  private rising: { tile: TileRef; x: number; z: number; at: number }[] = [];
  /** Arrows in flight (or stuck where they landed, fading). */
  private arrows: { flight: Flight; at: number }[] = [];
  private roster = Roster.empty();
  private rosterLoaded = false;
  private reporter = MoveReporter.start();
  private portals!: PortalWatch;
  private path = PathFollower.idle;
  private position: Vec2;
  private facing: number;
  /** Which way each figure was last drawn (side-on sprites keep it while walking up or down). */
  private readonly leftFacing = new Map<string, boolean>();
  private moving = false;
  private hovered: string | null = null;
  private leaving = false;
  private lastFrame = 0;

  constructor(
    private readonly root: HTMLElement,
    private config: GameConfig,
    private readonly rosterPanel: RosterPanel,
    private readonly overlay: HTMLElement,
  ) {
    this.position = { x: config.player.x, z: config.player.z };
    this.facing = config.player.facing;
    this.speaker.follow(this.media);
    this.announcer = new Announcer(root);
  }

  async start(): Promise<void> {
    this.showOverlay(`Loading ${this.config.mapName}…`);
    const response = await fetch(this.config.mapUrl, { headers: { Accept: "application/json" } });
    const mapData = (await response.json()).map_data;
    this.map = TileMap.parse(mapData);
    this.walk = Walkability.fromMap(this.map);
    const characterPacks = Object.values(this.config.characters).map((t) => parseTile(t).pack);
    // "town" has the coin found in containers; "battle" the hearts shown in fights; then the weapons' sheets.
    const weaponPacks = this.config.weapons.map((w) => parseTile(w.art).pack);
    const extras = [...(this.config.combat ? ["town", "battle"] : ["town"]), ...weaponPacks];
    this.sheets = await loadSheets(this.config.assetsUrl, [...new Set([...this.map.packs(), ...characterPacks, ...extras])]);

    this.view = new TileView(this.root, this.sheets);
    this.actions = new ActionButton(this.root, this.announcer, (action, data) => this.performAction(action, data), () => this.keyboard.letters);
    this.actions.setUsables(parseUsables(mapData.usables));
    this.actions.onFound = (usable, found) => this.found(usable, found);
    this.signs = new SignDialog(this.root, "kt", (action, data) => this.performAction(action, data), this.announcer);
    this.fights = new FightControls(this.root, this.announcer, (action, data) => this.performAction(action, data),
      this.config.username, this.config.combat, this.config.player.fighting === true);
    this.fights.listenForRightClick(this.view.canvas);
    this.inventory = new Inventory(this.root, "kt", {
      weapons: this.config.weapons, owned: this.config.inventory, holding: this.config.player.weapon ?? null,
      picture: (w) => this.tilePicture(parseTile(w.art)), perform: (action, data) => this.performAction(action, data), announcer: this.announcer,
      moderator: this.config.moderator,
    });
    this.shop = new Shop(this.root, "kt", {
      weapons: this.config.weapons, picture: (w) => this.tilePicture(parseTile(w.art)),
      perform: (action, data) => this.performAction(action, data), announcer: this.announcer, onBought: (kind) => this.inventory.add(kind),
    });
    this.rosterPanel.showFighters = this.config.combat;
    this.fights.onSwing = (username) => this.lunges.set(username.toLowerCase(), performance.now());
    this.fights.onShoot = (username, target, hit) => this.shoot(username, target, hit);
    this.fights.holding = () => this.inventory.holding;
    this.fights.onStruck = (username, hearts, refillAt) => {
      const p = this.roster.get(username);
      if (p) this.setRoster(this.roster.with({ ...p, hearts, refill_at: refillAt }));
    };
    this.fights.onKnockedOut = (username, x, z) => this.knockedOut(username, { x, z });
    this.keyboard.onAction = (action) => {
      if (action === "use") this.actions.use();
      else this.fights.attack();
    };
    this.describeCanvas();
    this.addPortalButtons();
    if (!this.walk.canOccupy(this.position.x, this.position.z)) this.position = this.map.spawn;
    this.portals = PortalWatch.at(this.position);
    this.root.dataset.selfCell = cellOf(this.position);
    this.root.dataset.zoom = String(this.view.zoom);
    this.draw();
    this.hideOverlay();

    await PreJoin.run(this.root, `Ready to join ${this.config.mapName}?`, this.media, this.speaker, this.prefs);
    // Start keyboard users in the world (the pre-join dialog, if shown, had focus).
    this.view.canvas.focus({ preventScroll: true });

    this.listenForPointer();
    this.listenForZoom();
    this.connect();
    this.root.dataset.ready = "true";
    requestAnimationFrame((t) => this.frame(t));
  }

  private connect(): void {
    this.cable.onUnauthorized = () => this.evicted();
    this.connection = new ConnectionNotice(this.root, this.announcer);
    this.connection.set(false); // until the socket opens
    this.cable.onStatus = (open) => this.connection.set(open);
    this.subscription = this.cable.subscribe(
      { channel: "Kenneytiny::MapChannel", map_id: this.config.mapId },
      {
        received: (msg) => this.receive(msg),
        rejected: () => this.showMessage(`Couldn't join ${this.config.mapName}. It may be full.`),
      },
    );
    this.call = new CallSession(
      this.root, this.config.username, this.config.videoMode, this.media, this.speaker,
      (action, data) => this.subscription.perform(action, data),
      (username) => this.avatarFor(username),
    );
    this.chat = new ChatPanel(this.root, this.root.querySelector<HTMLElement>(".kt-hud--top-right")!,
      { username: this.config.username, mapId: this.config.mapId, channel: "Kenneytiny::ChatChannel", namesUrl: "/kenneytiny/names" },
      this.cable, new ChatAlerts(this.speaker, "Kenney Tiny"));
    this.call.onChange = () => {
      this.renderRoster();
      this.chat.setCallThread(this.call.callThread());
    };
    this.call.announce = (text) => this.announcer.say(text);
    this.rosterPanel.onAction = (username) => this.call.activate(username);
    this.bindPlaces();
    this.cable.connect();
    // Leave the map as soon as the page goes away, so others see us go immediately.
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
      if (!this.isSelf(p.username) && !this.remotes.has(key)) this.remotes.set(key, { shown: { x: p.x, z: p.z }, movedAt: 0 });
    }
    for (const key of this.remotes.keys()) if (!next.has(key)) this.remotes.delete(key);
    if (membershipChanged) this.call.rosterChanged(next);
  }

  private renderRoster(): void {
    this.rosterPanel.render(this.roster.players(), this.config.username, (u) => this.call?.actionFor(u) ?? null);
  }

  /** Tells screen-reader users who's here on arrival, then who comes and goes. */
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
      if (p) remote.shown = glide(remote.shown, p, dt);
    }
    this.call.tick(this.position, this.roster);
    this.fights.update(this.roster.get(this.config.username));
    this.draw(now);
    requestAnimationFrame((t) => this.frame(t));
  }

  private moveSelf(dt: number, now: number): void {
    const from = this.position;
    let dir = keysToDirection(this.keyboard.keys);
    let walkFor = dt;
    if (dir.x !== 0 || dir.z !== 0) { // keys cancel click-to-move
      this.path = PathFollower.idle;
      this.pendingUse = null;
    }
    else if (!this.path.done) {
      const [rest, next] = this.path.steer(from);
      this.path = rest;
      dir = next ?? { x: 0, z: 0 };
      // Stop at the waypoint rather than overshoot a corner on a slow frame.
      walkFor = Math.min(dt, Math.hypot(dir.x, dir.z) / WALK_SPEED);
    }

    const to = advance(from, dir, walkFor, this.walk);
    this.moving = to.x !== from.x || to.z !== from.z;
    // The true direction: the action button uses what you face. Pushing
    // against something (a chest) turns you to face it.
    if (dir.x !== 0 || dir.z !== 0) this.facing = facingFor(dir);
    if (!this.moving && !this.path.done && dt > 0) this.path = PathFollower.idle; // blocked: give up
    this.position = to;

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
    if (portal) this.travel(portal.to);
  }

  private draw(now = 0): void {
    const still = this.reducedMotion.matches;
    const hopping = (moving: boolean) => (moving && !still && Math.floor(now / HOP_MS) % 2 === 1 ? 1 : 0);
    const figures: Figure[] = [];
    for (const p of this.roster.players()) {
      if (this.isSelf(p.username)) continue;
      const remote = this.remotes.get(p.username.toLowerCase());
      const shown = remote?.shown ?? p;
      const moving = remote ? now - remote.movedAt < STOPPED_AFTER_MS : false;
      figures.push(this.figureOf(p.username, p.character, this.lunged(p.username, shown, p.facing, now, still), p.facing, false,
        hopping(moving), this.hovered === p.username, this.heartsOf(p), p.weapon ?? null));
    }
    const me = this.roster.get(this.config.username);
    figures.push(this.figureOf(this.config.username, this.config.player.character, this.lunged(this.config.username, this.position, this.facing, now, still),
      this.facing, true, hopping(this.moving), false, me ? this.heartsOf(me) : null, this.inventory.holding));
    const lines: CallLine[] = [];
    for (const line of this.call?.lines() ?? []) {
      const from = this.positionOf(line.from);
      const to = this.positionOf(line.to);
      if (from && to) lines.push({ from, to });
    }
    this.view.draw(this.map, this.position, figures, lines, still ? 0 : now, this.scene(now, still));
  }

  /** Open containers drawn open, and what you found rising from them. */
  private scene(now: number, still: boolean): Scene {
    const swaps = new Map<TileObject, TileRef>();
    for (const [usable, object] of this.openable) {
      if (this.actions.isOpen(usable.x, usable.z)) swaps.set(object, parseTile(usable.opened!));
    }
    this.rising = this.rising.filter(({ at }) => now - at < COIN_MS);
    const rising = this.rising.flatMap(({ tile, x, z, at }) => {
      const shown = coinRise(now - at, still);
      return shown ? [{ tile, x, z, ...shown }] : [];
    });
    this.arrows = this.arrows.filter(({ flight, at }) => arrowAt(flight, now - at, still));
    const arrows = this.arrows.flatMap(({ flight, at }) => arrowAt(flight, now - at, still) ?? []);
    return { swaps, rising, arrows };
  }

  /** Someone shot an arrow: it flies from them to their target, or the way they face. */
  private shoot(username: string, target: string | null, hit: boolean): void {
    const from = this.positionOf(username);
    if (!from) return;
    const facing = this.isSelf(username) ? this.facing : this.roster.get(username)?.facing ?? 0;
    const at = target ? this.positionOf(target) : null;
    this.arrows.push({ flight: flight(from, facing, at, hit), at: performance.now() });
  }

  /** You found coins or a weapon: they rise from where they were (side by side), and you keep a weapon that's new. */
  private found(usable: MapUsable, found: { coins: number; weapon: string | null; kept: boolean }): void {
    const at = performance.now();
    const art = found.weapon ? this.config.weapons.find((w) => w.kind === found.weapon)?.art : undefined;
    const both = found.coins > 0 && art !== undefined;
    if (found.coins > 0) this.rising.push({ tile: COIN, x: usable.x - (both ? 0.3 : 0), z: usable.z, at });
    if (art) this.rising.push({ tile: parseTile(art), x: usable.x + (both ? 0.3 : 0), z: usable.z, at });
    if (found.weapon && found.kept) this.inventory.add(found.weapon);
  }

  /** Containers with an open tile, and the map object each one draws. */
  private get openable(): [MapUsable, TileObject][] {
    if (this.openableFor !== this.map) {
      this.openableFor = this.map;
      this.openableCache = this.actions.all().flatMap((u) => {
        const top = u.opened ? [...this.map.objects].reverse().find((o) => o.x === u.x && o.z === u.z) : undefined;
        return top ? [[u, top] as [MapUsable, TileObject]] : [];
      });
    }
    return this.openableCache;
  }

  private openableFor: TileMap | null = null;
  private openableCache: [MapUsable, TileObject][] = [];

  /**
   * Sends an action with where we are right now (`at`): moves are only
   * reported every 100 ms, and the server checks reach from where we are.
   * While not connected, says so instead.
   */
  private performAction(action: string, data: Record<string, unknown>): void {
    if (!this.subscription || this.leaving) return;
    if (!this.connection.online) return this.connection.refuse();
    const at = this.position;
    this.subscription.perform(action, { ...data, at: { x: at.x, z: at.z, facing: this.facing } });
  }

  /** Turns to face a neighbouring cell (to use what's on it). */
  private faceTowards(target: Vec2): void {
    const dx = target.x - Math.round(this.position.x);
    const dz = target.z - Math.round(this.position.z);
    if (dx === 0 && dz === 0) return;
    this.facing = facingFor({ x: dx, z: dz });
  }

  /** Hearts over someone, in a fight while hurt. */
  private heartsOf(p: PlayerState): number | null {
    return this.config.combat ? heartsShown(p, Date.now()) : null;
  }

  /** Where to draw someone who just swung: a quick lunge toward where they face (held still with reduced motion). */
  private lunged(username: string, at: Vec2, facing: number, now: number, still: boolean): Vec2 {
    const key = username.toLowerCase();
    const started = this.lunges.get(key);
    if (started === undefined) return at;
    const t = (now - started) / LUNGE_MS;
    if (t >= 1 || t < 0) {
      this.lunges.delete(key);
      return at;
    }
    // Reduced motion: a still step forward for the moment of the swing, not a slide.
    const reach = still ? LUNGE / 2 : LUNGE * Math.sin(Math.PI * t);
    return { x: at.x + Math.sin(facing) * reach, z: at.z + Math.cos(facing) * reach };
  }

  /** Knocked out: back to the spawn (the server has moved them already). */
  private knockedOut(username: string, at: Vec2): void {
    if (this.isSelf(username)) {
      this.position = at;
      this.path = PathFollower.idle;
      this.pendingUse = null;
      this.portals = PortalWatch.at(at);
      this.root.dataset.selfCell = cellOf(at);
      return;
    }
    const p = this.roster.get(username);
    if (p) this.setRoster(this.roster.moved(username, at.x, at.z, p.facing));
    const remote = this.remotes.get(username.toLowerCase());
    if (remote) remote.shown = at; // a knock-out is a jump, not a walk
  }

  private figureOf(name: string, character: string, at: Vec2, facing: number, self: boolean, hop: number, highlighted: boolean,
                   hearts: number | null = null, weapon: string | null = null): Figure {
    // Sprites only flip left and right: facing straight up or down keeps the last side.
    const key = name.toLowerCase();
    const flip = facesLeftAfter(this.leftFacing.get(key) ?? false, facing);
    this.leftFacing.set(key, flip);
    const art = weapon ? this.config.weapons.find((w) => w.kind === weapon)?.art : undefined;
    return { x: at.x, z: at.z, tile: this.tileOf(character), flip, name, self, hop, highlighted, hearts, weapon: art ? parseTile(art) : null };
  }

  private tileOf(character: string): TileRef {
    return parseTile(this.config.characters[character] ?? Object.values(this.config.characters)[0]);
  }

  /** A player's character as a small picture, for their video tile when the camera is off. */
  private avatarFor(username: string): string | null {
    const character = this.isSelf(username) ? this.config.player.character : this.roster.get(username)?.character;
    return character ? this.tileImage(this.tileOf(character)) : null;
  }

  /** A tile as a picture (decorative: the control around it is labelled), for the inventory. */
  private tilePicture(tile: TileRef): HTMLElement {
    const img = document.createElement("img");
    img.alt = "";
    img.src = this.tileImage(tile) ?? "";
    return img;
  }

  /** A tile, scaled up crisply, as a data URL (cached), or null before its sheet loads. */
  private tileImage(tile: TileRef): string | null {
    const key = `${tile.pack}:${tile.index}`;
    const cached = this.tileImages.get(key);
    if (cached) return cached;
    const sheet = this.sheets.get(tile.pack);
    if (!sheet) return null;
    const size = TILE_PX * 4;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    const { sx, sy } = sourceOf(tile);
    ctx.drawImage(sheet, sx, sy, TILE_PX, TILE_PX, 0, 0, size, size);
    const url = canvas.toDataURL();
    this.tileImages.set(key, url);
    return url;
  }

  private positionOf(username: string): Vec2 | null {
    if (this.isSelf(username)) return this.position;
    const key = username.toLowerCase();
    return this.remotes.get(key)?.shown ?? this.roster.get(key) ?? null;
  }

  /** The menu's "Go to …" list: the same as walking into that portal. */
  private bindPlaces(): void {
    this.root.querySelector("[data-places]")?.addEventListener("click", (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>("[data-portal-to]");
      if (!button) return;
      this.root.querySelector<HTMLElement>("#kt-menu")?.hidePopover();
      this.travel(button.dataset.portalTo!);
    });
  }

  /** Rebuilds the "Go to …" list from the map's (visible) portals. */
  private renderPlaces(): void {
    const list = this.root.querySelector<HTMLElement>("[data-places]");
    if (!list) return;
    list.replaceChildren(...this.map.portals.map((portal) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "kt-menu__item";
      button.dataset.portalTo = portal.to;
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("class", "kt-icon");
      icon.setAttribute("aria-hidden", "true");
      icon.setAttribute("focusable", "false");
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", "#kt-icon-door");
      icon.append(use);
      const text = document.createElement("span");
      text.textContent = `Go to ${portal.label}`;
      button.append(icon, text);
      const item = document.createElement("li");
      item.append(button);
      return item;
    }));
    const item = this.root.querySelector<HTMLElement>("[data-places-item]");
    if (item) item.hidden = this.map.portals.length === 0;
  }

  /**
   * A moderator saved this map: redraw it in place (calls and chat carry on).
   * If we're now standing somewhere blocked, we move to the spawn point. A
   * changed video mode needs the page reloaded, since calls are set up for it.
   */
  private async reloadMap(): Promise<void> {
    const response = await fetch(this.config.mapUrl, { headers: { Accept: "application/json" } });
    if (response.status === 404) return this.mapClosed();
    if (!response.ok) return;
    const json = await response.json();
    if (json.video_mode !== this.config.videoMode) {
      window.location.reload();
      return;
    }
    const map = TileMap.parse(json.map_data);
    this.actions.setUsables(parseUsables(json.map_data.usables));
    const missing = map.packs().filter((pack) => !this.sheets.has(pack));
    if (missing.length) this.sheets = new Map([...this.sheets, ...(await loadSheets(this.config.assetsUrl, missing))]);
    this.view.setSheets(this.sheets);
    this.map = map;
    this.walk = Walkability.fromMap(map);
    this.view.clearButtons();
    this.addPortalButtons();
    this.renderPlaces();
    this.config = { ...this.config, mapName: json.name };
    for (const el of this.root.querySelectorAll("[data-map-name]")) el.textContent = json.name;
    this.describeCanvas();
    this.path = PathFollower.idle;
    if (!this.walk.canOccupy(this.position.x, this.position.z)) {
      this.position = map.spawn;
      this.portals = PortalWatch.at(map.spawn);
      this.subscription.perform("move", { x: map.spawn.x, z: map.spawn.z, facing: this.facing });
    }
    this.root.dataset.mapVersion = String(Number(this.root.dataset.mapVersion ?? 0) + 1);
    this.announcer.say(`${json.name} was just changed by a moderator.`);
  }

  /** A moderator deleted this map: everyone here goes to the space's home map. */
  private mapClosed(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.announcer.say(`${this.config.mapName} has been closed.`);
    window.location.assign(this.config.spaceUrl);
  }

  /**
   * The space closed, or we may no longer be in it (made private, password
   * changed, removed as a member): its front door says which, and lets us back
   * in where possible.
   */
  private leaveSpace(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.announcer.say(`You can't stay in ${this.config.spaceName} any more.`);
    window.location.assign(this.config.spaceUrl);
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
    const places = this.map.portals.length ? " The menu lists places to go." : "";
    const attack = this.config.combat && this.config.player.fighting ? ` ${keyLabel("attack", this.keyboard.letters)} or right-click to attack.` : "";
    canvas.setAttribute("aria-label",
      `${this.config.mapName}. Use the ${keys} to walk, ${use} to open things and read signs, and plus or minus to zoom.${attack}${places}`);
  }

  /** Walks through a portal: the server places us at the portal's arrival point. */
  private travel(slug: string): void {
    if (this.leaving) return;
    this.leaving = true;
    const label = this.map.portals.find((p) => p.to === slug)?.label;
    if (label) this.announcer.say(`Going to ${label}…`);
    this.subscription.perform("move", { x: this.position.x, z: this.position.z, facing: this.facing });
    window.location.assign(`${this.config.spaceUrl}/maps/${encodeURIComponent(slug)}?from=${encodeURIComponent(this.config.mapSlug)}`);
  }

  private addPortalButtons(): void {
    for (const portal of this.map.portals) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "kt-portal";
      button.dataset.portal = portal.to;
      button.textContent = `→ ${portal.label}`;
      button.title = `Walk to ${portal.label}`;
      button.addEventListener("click", () => this.walkTo({ x: portal.x, z: portal.z }));
      this.view.addButton(button, { x: portal.x, z: portal.z });
    }
  }

  private listenForPointer(): void {
    this.view.canvas.addEventListener("pointermove", (e) => this.hover(this.callableAt(e.clientX, e.clientY)));
    this.view.canvas.addEventListener("click", (e) => {
      const player = this.callableAt(e.clientX, e.clientY);
      if (player) {
        this.call.activate(player);
        return;
      }
      const at = this.view.gridAt(e.clientX, e.clientY);
      if (!at) return;
      const usable = this.actions.at(Math.round(at.x), Math.round(at.z));
      if (usable && inReach(this.position, usable)) {
        this.path = PathFollower.idle;
        this.faceTowards(usable);
        this.actions.useAt(usable);
        return;
      }
      this.walkTo(at);
      this.pendingUse = usable ?? null;
    });
    this.view.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.zoomBy(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
  }

  /** The other player under a screen point whom clicking would call (or whose call it would join). */
  private callableAt(clientX: number, clientY: number): string | null {
    const at = this.view.gridAt(clientX, clientY);
    if (!at) return null;
    const others = [...this.remotes].map(([key, r]) => ({ username: this.roster.get(key)?.username ?? key, position: r.shown }));
    const hit = nearest(others, at);
    const action = hit ? this.call.actionFor(hit.username) : null;
    return hit && (action === "call" || action === "join") ? hit.username : null;
  }

  private hover(username: string | null): void {
    if (username === this.hovered) return;
    this.hovered = username;
    this.view.canvas.style.cursor = username ? "pointer" : "";
  }

  /** Zoom buttons, and + / - while the world has focus. */
  private listenForZoom(): void {
    for (const button of this.root.querySelectorAll<HTMLButtonElement>("[data-zoom]")) {
      button.addEventListener("click", () => this.zoomBy(button.dataset.zoom === "in" ? 1 : -1));
    }
    this.view.canvas.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "+" || e.key === "=") this.zoomBy(1);
      else if (e.key === "-" || e.key === "_") this.zoomBy(-1);
      else return;
      e.preventDefault();
    });
  }

  private zoomBy(step: number): void {
    const zoom = Camera.clampZoom(this.view.zoom + step);
    if (zoom === this.view.zoom) return;
    this.view.zoom = zoom;
    this.root.dataset.zoom = String(zoom);
  }

  /** Click-to-move: a path around walls and through doors (or as close as you can get). */
  private walkTo(target: Vec2): void {
    this.pendingUse = null;
    this.path = PathFollower.along(findPath(this.walk, this.position, target));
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
    link.href = "/";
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
