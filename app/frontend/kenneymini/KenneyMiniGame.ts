import type { Object3D } from "three";
import { CableClient, type Subscription } from "../framework/cable/CableClient";
import { ActionButton } from "../framework/grid/ActionButton";
import { inReach } from "../framework/grid/ActionTarget";
import { arrowAt, flight, type Flight } from "../framework/grid/Arrows";
import { coinRise } from "../framework/grid/CoinRise";
import { FightControls } from "../framework/grid/FightControls";
import { MAX_HEARTS, heartsShown } from "../framework/grid/Fights";
import { parseUsables, type MapUsable } from "../framework/grid/Usables";
import type { Weapon } from "../framework/grid/Weapons";
import { keyLabel } from "../framework/input/ActionKeys";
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
import { ChatAlerts } from "../framework/chat/ChatAlerts";
import { ChatPanel } from "../framework/chat/ChatPanel";
import { MapData } from "./core/MapData";
import { MoveReporter } from "../framework/grid/MoveReporter";
import { nearest } from "../framework/grid/Picking";
import { MAX_FRAME, WALK_SPEED, advance, facingFor } from "../framework/grid/Movement";
import { findPath } from "../framework/grid/Pathfinder";
import { PathFollower } from "../framework/grid/PathFollower";
import { PortalWatch } from "../framework/grid/PortalWatch";
import { Roster } from "../framework/grid/Roster";
import { keysToWorldDirection } from "../framework/three/core/ScreenDirection";
import { cellOf, type PlayerState, type Vec2 } from "../framework/grid/types";
import { Walkability } from "../framework/grid/Walkability";
import type { RosterPanel } from "../framework/ui/RosterPanel";
import { KeyboardInput } from "../framework/input/KeyboardInput";
import { Avatar } from "./render/Avatar";
import { CallLines } from "../framework/three/CallLines";
import { ModelLibrary } from "../framework/three/ModelLibrary";
import { NpcCamera } from "./render/NpcCamera";
import { Thumbnails } from "./editor/render/Thumbnails";
import { WorldView } from "./render/WorldView";
import { CallSession, type VideoMode } from "../framework/video/CallSession";

export interface GameConfig {
  readonly username: string;
  readonly mapId: number;
  readonly mapSlug: string;
  readonly mapName: string;
  readonly mapUrl: string;
  /** The space's front door: /kenneymini/spaces/<slug>. Its maps live under it. */
  readonly spaceUrl: string;
  readonly spaceName: string;
  readonly videoMode: VideoMode;
  /** The space allows combat (Space#combat?). */
  readonly combat: boolean;
  readonly assetsUrl: string;
  readonly player: PlayerState;
  /** Kenney Mini's weapons, with their held models (Framework::Weapons.for_page). */
  readonly weapons: readonly Weapon[];
  /** The weapon kinds you've kept. */
  readonly inventory: readonly string[];
  /** A moderator of this space (they may give themselves things). */
  readonly moderator: boolean;
}

const HEARTBEAT_MS = 15_000;
const ARROW = "characters/weapon-arrow";
const ARROW_HEIGHT = 0.5; // about hand height
const ARROW_SCALE = 1.5;

/**
 * Imperative shell for the Kenney Mini world: wires the cable, input, renderer
 * and call session to the pure core (Roster, Movement, Walkability, MoveReporter,
 * PortalWatch).
 */
export class KenneyMiniGame {
  private readonly library: ModelLibrary;
  private readonly keyboard = new KeyboardInput();
  private readonly cable = new CableClient();
  private readonly avatars = new Map<string, Avatar>();
  private readonly pendingAvatars = new Set<string>();
  private readonly prefs = new DevicePreferences();
  private readonly media = new LocalMedia(this.prefs);
  private readonly speaker = new SpeakerOutput();
  private readonly callLines = new CallLines();
  private readonly announcer: Announcer;
  private readonly reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  private rosterLoaded = false;
  private view!: WorldView;
  private map!: MapData;
  private walk!: Walkability;
  private self!: Avatar;
  private subscription!: Subscription;
  private call!: CallSession;
  private chat!: ChatPanel;
  private actions!: ActionButton;
  private signs!: SignDialog;
  private fights!: FightControls;
  private connection!: ConnectionNotice;
  private inventory!: Inventory;
  private shop!: Shop;
  private thumbnails: Thumbnails | null = null;
  /** Security's pretend camera, while you're talking to them. */
  private npcCamera: NpcCamera | null = null;
  /** Clicked a container or sign: use it on arrival. */
  private pendingUse: MapUsable | null = null;
  /** Coins and weapons you found, rising from their containers. */
  private coins: { object: Object3D; x: number; z: number; at: number }[] = [];
  /** Arrows in flight (or stuck where they landed), once their model has loaded. */
  private arrows: { object: Object3D; flight: Flight; at: number }[] = [];
  private roster = Roster.empty();
  private reporter = MoveReporter.start();
  private portals!: PortalWatch;
  private portalLabels: Object3D[] = [];
  private path = PathFollower.idle;
  private hovered: string | null = null;
  private leaving = false;
  private facing: number;
  private lastFrame = 0;

  constructor(
    private readonly root: HTMLElement,
    private config: GameConfig,
    private readonly rosterPanel: RosterPanel,
    private readonly overlay: HTMLElement,
  ) {
    this.library = new ModelLibrary(config.assetsUrl);
    this.facing = config.player.facing;
    this.speaker.follow(this.media);
    this.announcer = new Announcer(root);
  }

  async start(): Promise<void> {
    this.showOverlay(`Loading ${this.config.mapName}…`);
    const mapData = (await (await fetch(this.config.mapUrl)).json()).map_data;
    this.map = MapData.parse(mapData);
    this.walk = Walkability.fromMap(this.map);
    this.view = new WorldView(this.root);
    this.actions = new ActionButton(this.root, this.announcer, (action, data) => this.performAction(action, data), () => this.keyboard.letters);
    this.actions.setUsables(parseUsables(mapData.usables));
    this.actions.onFound = (usable, found) => this.found(usable, found);
    this.actions.onTalk = (npc) => void this.talkTo(npc);
    this.signs = new SignDialog(this.root, "km", (action, data) => this.performAction(action, data), this.announcer);
    this.fights = new FightControls(this.root, this.announcer, (action, data) => this.performAction(action, data),
      this.config.username, this.config.combat, this.config.player.fighting === true);
    this.rosterPanel.showFighters = this.config.combat;
    this.inventory = new Inventory(this.root, "km", {
      weapons: this.config.weapons, owned: this.config.inventory, holding: this.config.player.weapon ?? null,
      picture: (w) => this.modelPicture(w.art), perform: (action, data) => this.performAction(action, data), announcer: this.announcer,
      moderator: this.config.moderator,
    });
    this.shop = new Shop(this.root, "km", {
      weapons: this.config.weapons, picture: (w) => this.modelPicture(w.art),
      perform: (action, data) => this.performAction(action, data), announcer: this.announcer, onBought: (kind) => this.inventory.add(kind),
    });
    this.fights.onSwing = (username) => this.avatarOf(username)?.swing();
    this.fights.onShoot = (username, target, hit) => {
      this.avatarOf(username)?.swing(); // the bow's shot (Grips.attackFor)
      void this.shoot(username, target, hit);
    };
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
    await this.view.addMap(this.map, this.library);
    this.view.add(this.callLines.root);
    this.addPortalLabels();

    const start = this.walk.canOccupy(this.config.player.x, this.config.player.z) ? this.config.player : { ...this.config.player, ...this.map.spawn };
    this.self = await Avatar.create(this.library, start, false);
    this.view.add(this.self.root);
    this.view.follow(this.self.position, 0, true);
    this.portals = PortalWatch.at(start);
    this.root.dataset.selfCell = cellOf(start);
    this.view.render();
    this.hideOverlay();

    // Start keyboard users in the world. The camera and mic are asked for when a call starts (MediaGate).
    this.view.canvas.focus({ preventScroll: true });

    this.listenForPointer();
    this.fights.listenForRightClick(this.view.canvas);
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
      { channel: "Kenneymini::MapChannel", map_id: this.config.mapId },
      {
        received: (msg) => this.receive(msg),
        rejected: () => this.showMessage(`Couldn't join ${this.config.mapName}. It may be full.`),
      },
    );
    this.call = new CallSession(
      this.root, this.config.username, this.config.videoMode, this.media, this.speaker,
      (action, data) => this.subscription.perform(action, data),
      (username) => {
        const character = this.roster.get(username)?.character;
        return character ? `${this.config.assetsUrl}/characters/previews/${character}.png` : null;
      },
      new MediaGate(this.root, this.media, this.speaker, this.prefs),
    );
    const alerts = new ChatAlerts(this.speaker, "Kenney Mini");
    this.chat = new ChatPanel(this.root, this.root.querySelector<HTMLElement>(".km-hud--top-right")!,
      { username: this.config.username, mapId: this.config.mapId, channel: "Kenneymini::ChatChannel", namesUrl: "/kenneymini/names" },
      this.cable, alerts);
    this.call.onChange = () => {
      this.renderRoster();
      this.chat.setCallThread(this.call.callThread());
    };
    this.call.announce = (text) => this.announcer.say(text);
    this.call.onNpcEnded = () => {
      this.npcCamera?.dispose();
      this.npcCamera = null;
    };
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
      case "player_moved":
        if (!this.isSelf(msg.username as string)) {
          this.setRoster(this.roster.moved(msg.username as string, msg.x as number, msg.z as number, msg.facing as number));
        }
        break;
      case "wielded": {
        const username = msg.username as string;
        const weapon = (msg.weapon as string | null) ?? undefined;
        if (this.isSelf(username)) this.inventory.held(weapon ?? null);
        const p = this.roster.get(username);
        if (p) this.setRoster(this.roster.with({ ...p, weapon }));
        break;
      }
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
    this.syncAvatars();
    if (membershipChanged) this.call.rosterChanged(next);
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

  private renderRoster(): void {
    this.rosterPanel.render(this.roster.players(), this.config.username, (u) => this.call.actionFor(u));
  }

  private syncAvatars(): void {
    for (const p of this.roster.players()) {
      if (this.isSelf(p.username)) continue;
      const key = p.username.toLowerCase();
      const avatar = this.avatars.get(key);
      if (avatar) avatar.setState(p.x, p.z, p.facing);
      else if (!this.pendingAvatars.has(key)) void this.addAvatar(key, p);
    }
    for (const [key, avatar] of this.avatars) {
      if (!this.roster.has(key)) {
        avatar.dispose();
        this.avatars.delete(key);
      }
    }
  }

  private async addAvatar(key: string, p: PlayerState): Promise<void> {
    this.pendingAvatars.add(key);
    try {
      const avatar = await Avatar.create(this.library, p, true);
      const latest = this.roster.get(p.username);
      if (!latest) return;
      avatar.setState(latest.x, latest.z, latest.facing);
      this.avatars.set(key, avatar);
      this.view.add(avatar.root);
    } finally {
      this.pendingAvatars.delete(key);
    }
  }

  private frame(now: number): void {
    const dt = this.lastFrame ? Math.min(MAX_FRAME, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now;
    if (!this.leaving) this.moveSelf(dt, now);
    for (const avatar of this.avatars.values()) avatar.update(dt);
    this.self.update(dt);
    this.updateContainers(dt, now);
    this.updateHearts();
    this.call.tick(this.self.position, this.roster);
    this.callLines.update(this.call.lines(), (u) => this.positionOf(u), dt);
    this.npcCamera?.update(dt, this.reducedMotion.matches);
    this.view.follow(this.self.position, dt, this.reducedMotion.matches);
    this.view.render();
    requestAnimationFrame((t) => this.frame(t));
  }

  private moveSelf(dt: number, now: number): void {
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
    // The action button uses what you face. Pushing against something (a chest) turns you to face it.
    if (dir.x !== 0 || dir.z !== 0) this.facing = facingFor(dir);
    if (!moved && !this.path.done && dt > 0) this.path = PathFollower.idle; // blocked (e.g. by a corner slide): give up
    this.self.setState(to.x, to.z, this.facing);
    this.self.setMoving(moved);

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

  /** Hearts on labels and in your HUD, in a fight while hurt; and weapons in hands. */
  private updateHearts(): void {
    const me = this.roster.get(this.config.username);
    this.fights.update(me);
    void this.self?.hold(this.library, this.inventory.holding, this.artOf(this.inventory.holding));
    for (const p of this.roster.players()) {
      if (!this.isSelf(p.username)) void this.avatars.get(p.username.toLowerCase())?.hold(this.library, p.weapon ?? null, this.artOf(p.weapon ?? null));
    }
    if (!this.config.combat) return;
    const at = Date.now();
    for (const p of this.roster.players()) this.avatarOf(p.username)?.setHearts(heartsShown(p, at), MAX_HEARTS);
  }

  private avatarOf(username: string): Avatar | undefined {
    return this.isSelf(username) ? this.self : this.avatars.get(username.toLowerCase());
  }

  /** Knocked out: back to the spawn (the server has moved them already). */
  private knockedOut(username: string, at: Vec2): void {
    if (this.isSelf(username)) {
      this.self.snapTo(at.x, at.z);
      this.path = PathFollower.idle;
      this.pendingUse = null;
      this.portals = PortalWatch.at(at);
      this.root.dataset.selfCell = cellOf(at);
      return;
    }
    const p = this.roster.get(username);
    if (p) this.setRoster(this.roster.moved(username, at.x, at.z, p.facing));
    this.avatars.get(username.toLowerCase())?.snapTo(at.x, at.z);
  }

  /** Opens and closes containers as the server says, and raises found coins. */
  private updateContainers(dt: number, now: number): void {
    const still = this.reducedMotion.matches;
    for (const u of this.actions.all()) {
      if (u.kind !== "sign" && u.kind !== "npc") this.view.setOpen(u.x, u.z, this.actions.isOpen(u.x, u.z), still);
    }
    this.view.update(dt, still);
    this.coins = this.coins.filter((coin) => {
      const shown = coinRise(now - coin.at, still);
      if (!shown) {
        this.view.remove(coin.object);
        return false;
      }
      coin.object.position.set(coin.x, 0.6 + shown.rise, coin.z);
      coin.object.scale.setScalar(shown.alpha);
      if (!still) coin.object.rotation.y += dt * 4;
      return true;
    });
    this.arrows = this.arrows.filter((arrow) => {
      const shown = arrowAt(arrow.flight, now - arrow.at, still);
      if (!shown) {
        this.view.remove(arrow.object);
        return false;
      }
      arrow.object.position.set(shown.x, ARROW_HEIGHT + shown.lift, shown.z);
      arrow.object.rotation.y = shown.heading; // the model's grey tip is along +z
      return true;
    });
  }

  /**
   * Talks to someone who isn't a person (Security), clicked from anywhere
   * or used with the action key: a pretend call with their model on camera
   * and what they say (CallSession#talkTo).
   */
  private async talkTo(npc: MapUsable): Promise<void> {
    if (!this.call || this.call.talkingTo(npc.name)) return;
    const object = [...this.map.objects].reverse().find((o) => o.x === npc.x && o.z === npc.z);
    if (!object) return;
    const camera = await NpcCamera.create(this.library, `${object.pack}/${object.model}`);
    this.call.talkTo({ name: npc.name, stream: camera.stream, words: npc.text }); // ends any other first (onNpcEnded)
    this.npcCamera = camera;
  }

  /** The npc nearest a screen point, if close enough on the ground (as for players). */
  private npcAt(clientX: number, clientY: number): MapUsable | null {
    const at = this.view.groundAt(clientX, clientY);
    const npcs = this.actions.all().filter((u) => u.kind === "npc").map((u) => ({ position: { x: u.x, z: u.z }, usable: u }));
    return at ? nearest(npcs, at)?.usable ?? null : null;
  }

  /** Someone shot an arrow: it flies from them to their target, or the way they face. */
  private async shoot(username: string, target: string | null, hit: boolean): Promise<void> {
    const from = this.positionOf(username);
    if (!from) return;
    const facing = this.isSelf(username) ? this.facing : this.roster.get(username)?.facing ?? 0;
    const at = target ? this.positionOf(target) : null;
    const shot = { flight: flight({ ...from }, facing, at && { ...at }, hit), at: performance.now() };
    const { object } = await this.library.instance(ARROW);
    object.scale.setScalar(ARROW_SCALE);
    object.position.set(shot.flight.from.x, ARROW_HEIGHT, shot.flight.from.z);
    this.view.add(object);
    this.arrows.push({ object, ...shot });
  }

  /** You found coins or a weapon: they rise from where they were (side by side), and you keep a weapon that's new. */
  private found(usable: MapUsable, found: { coins: number; weapon: string | null; kept: boolean }): void {
    const art = this.artOf(found.weapon);
    const both = found.coins > 0 && art !== null;
    if (found.coins > 0) void this.addRising("dungeon/coin", usable.x - (both ? 0.3 : 0), usable.z);
    if (art) void this.addRising(art, usable.x + (both ? 0.3 : 0), usable.z);
    if (found.weapon && found.kept) this.inventory.add(found.weapon);
  }

  private async addRising(key: string, x: number, z: number): Promise<void> {
    const { object } = await this.library.instance(key);
    object.position.set(x, 0.6, z);
    this.view.add(object);
    this.coins.push({ object, x, z, at: performance.now() });
  }

  /** A weapon kind's model (the held one), or null. */
  private artOf(kind: string | null): string | null {
    return kind ? this.config.weapons.find((w) => w.kind === kind)?.art ?? null : null;
  }

  /** A model as a small picture (decorative: the control around it is labelled), for the inventory. */
  private modelPicture(key: string): HTMLElement {
    const img = document.createElement("img");
    img.alt = "";
    void (this.thumbnails ??= new Thumbnails(this.library)).get(key).then((url) => (img.src = url)).catch(() => {});
    return img;
  }

  /**
   * Sends an action with where we are right now (`at`): moves are only
   * reported every 100 ms, and the server checks reach from where we are.
   * While not connected, says so instead.
   */
  private performAction(action: string, data: Record<string, unknown>): void {
    if (!this.subscription || this.leaving) return;
    if (!this.connection.online) return this.connection.refuse();
    const at = this.self.position;
    this.subscription.perform(action, { ...data, at: { x: at.x, z: at.z, facing: this.facing } });
  }

  /** Turns to face a neighbouring cell (to use what's on it). */
  private faceTowards(target: Vec2): void {
    const dx = target.x - Math.round(this.self.position.x);
    const dz = target.z - Math.round(this.self.position.z);
    if (dx === 0 && dz === 0) return;
    this.facing = facingFor({ x: dx, z: dz });
    this.self.setState(this.self.position.x, this.self.position.z, this.facing);
  }

  /** The menu's "Go to …" list: the same as walking into that portal. */
  private bindPlaces(): void {
    this.root.querySelector("[data-places]")?.addEventListener("click", (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>("[data-portal-to]");
      if (!button) return;
      this.root.querySelector<HTMLElement>("#km-menu")?.hidePopover();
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
      button.className = "km-menu__item";
      button.dataset.portalTo = portal.to;
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("class", "km-icon");
      icon.setAttribute("aria-hidden", "true");
      icon.setAttribute("focusable", "false");
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", "#km-icon-door");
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
   * A moderator saved this map: rebuild it in place (calls and chat carry on).
   * If we're now standing somewhere blocked, we move to the spawn point.
   * A changed video mode needs the page reloaded, since calls are set up for it.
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
    this.map = MapData.parse(json.map_data);
    this.actions.setUsables(parseUsables(json.map_data.usables));
    this.walk = Walkability.fromMap(this.map);
    await this.view.replaceMap(this.map, this.library);
    this.addPortalLabels();
    this.renderPlaces();
    this.config = { ...this.config, mapName: json.name };
    for (const el of this.root.querySelectorAll("[data-map-name]")) el.textContent = json.name;
    this.describeCanvas();
    this.path = PathFollower.idle;
    if (!this.walk.canOccupy(this.self.position.x, this.self.position.z)) {
      this.self.setState(this.map.spawn.x, this.map.spawn.z, this.facing);
      this.portals = PortalWatch.at(this.map.spawn);
      this.subscription.perform("move", { x: this.map.spawn.x, z: this.map.spawn.z, facing: this.facing });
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
    const attack = this.config.combat && this.config.player.fighting ? ` ${keyLabel("attack", this.keyboard.letters)} or right-click to attack.` : "";
    canvas.setAttribute("aria-label",
      `${this.config.mapName}. Use the ${keys} to walk, and ${use} to open things, read signs and talk.${attack} The menu lists places to go.`);
  }

  /** Walks through a portal: the server places us at the portal's arrival point. */
  private travel(slug: string): void {
    if (this.leaving) return;
    this.leaving = true;
    const label = this.map.portals.find((p) => p.to === slug)?.label;
    if (label) this.announcer.say(`Going to ${label}…`);
    this.subscription.perform("move", { x: this.self.position.x, z: this.self.position.z, facing: this.facing });
    window.location.assign(`${this.config.spaceUrl}/maps/${encodeURIComponent(slug)}?from=${encodeURIComponent(this.config.mapSlug)}`);
  }

  private addPortalLabels(): void {
    for (const label of this.portalLabels) this.view.remove(label);
    this.portalLabels = [];
    for (const portal of this.map.portals) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "km-portal";
      button.dataset.portal = portal.to;
      button.textContent = `→ ${portal.label}`;
      button.title = `Walk to ${portal.label}`;
      button.addEventListener("click", () => {
        this.walkTo({ x: portal.x, z: portal.z });
      });
      this.portalLabels.push(this.view.addLabel(button, { x: portal.x, z: portal.z }));
    }
  }

  private listenForPointer(): void {
    this.view.canvas.addEventListener("pointermove", (e) => {
      this.hover(this.playerAt(e.clientX, e.clientY));
      if (!this.hovered) this.view.canvas.style.cursor = this.npcAt(e.clientX, e.clientY) ? "pointer" : "";
    });
    this.view.canvas.addEventListener("click", (e) => {
      const player = this.playerAt(e.clientX, e.clientY);
      const action = player ? this.call.actionFor(player) : null;
      if (player && (action === "call" || action === "join")) {
        this.call.activate(player);
        return;
      }
      const npc = this.npcAt(e.clientX, e.clientY);
      if (npc) {
        void this.talkTo(npc); // click to talk, from anywhere (Steven, 2026-12-22)
        return;
      }
      const at = this.view.groundAt(e.clientX, e.clientY);
      if (!at) return;
      const usable = this.actions.at(Math.round(at.x), Math.round(at.z));
      if (usable && inReach(this.self.position, usable)) {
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
      this.view.zoomBy(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
  }

  /** Click-to-move: a path around walls and through doors (or as close as you can get). */
  private walkTo(target: Vec2): void {
    this.pendingUse = null;
    this.path = PathFollower.along(findPath(this.walk, this.self.position, target));
  }

  /** The other player nearest a screen point, if close enough on the ground. */
  private playerAt(clientX: number, clientY: number): string | null {
    const at = this.view.groundAt(clientX, clientY);
    const hit = at ? nearest(this.avatars.values(), at) : null;
    return hit ? hit.username : null;
  }

  private hover(username: string | null): void {
    const action = username ? this.call.actionFor(username) : null;
    const target = action === "call" || action === "join" ? username : null;
    if (target === this.hovered) return;
    if (this.hovered) this.avatars.get(this.hovered.toLowerCase())?.setHighlighted(false);
    if (target) this.avatars.get(target.toLowerCase())?.setHighlighted(true);
    this.hovered = target;
    this.view.canvas.style.cursor = target ? "pointer" : "";
  }

  private positionOf(username: string): Vec2 | null {
    if (this.isSelf(username)) return this.self.position;
    return this.avatars.get(username.toLowerCase())?.position ?? null;
  }

  private isSelf(username: string): boolean {
    return username.toLowerCase() === this.config.username.toLowerCase();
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
