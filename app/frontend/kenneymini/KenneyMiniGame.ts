import { CableClient, type Subscription } from "../framework/cable/CableClient";
import { MapData } from "./core/MapData";
import { MoveReporter } from "./core/MoveReporter";
import { MAX_FRAME, advance, facingFor, towards } from "./core/Movement";
import { Roster } from "./core/Roster";
import { keysToWorldDirection } from "./core/ScreenDirection";
import { cellOf, type PlayerState, type Vec2 } from "./core/types";
import { Walkability } from "./core/Walkability";
import { RosterPanel } from "./hud/RosterPanel";
import { KeyboardInput } from "./input/KeyboardInput";
import { Avatar } from "./render/Avatar";
import { ModelLibrary } from "./render/ModelLibrary";
import { WorldView } from "./render/WorldView";

export interface GameConfig {
  readonly username: string;
  readonly mapId: number;
  readonly mapUrl: string;
  readonly assetsUrl: string;
  readonly player: PlayerState;
}

const HEARTBEAT_MS = 15_000;

/**
 * Imperative shell for the Kenney Mini world: wires the cable, input and
 * renderer to the pure core (Roster, Movement, Walkability, MoveReporter).
 */
export class KenneyMiniGame {
  private readonly library: ModelLibrary;
  private readonly keyboard = new KeyboardInput();
  private readonly cable = new CableClient();
  private readonly avatars = new Map<string, Avatar>();
  private readonly pendingAvatars = new Set<string>();
  private view!: WorldView;
  private walk!: Walkability;
  private self!: Avatar;
  private subscription!: Subscription;
  private roster = Roster.empty();
  private reporter = MoveReporter.start();
  private clickTarget: Vec2 | null = null;
  private facing: number;
  private lastFrame = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly config: GameConfig,
    private readonly rosterPanel: RosterPanel,
    private readonly overlay: HTMLElement,
  ) {
    this.library = new ModelLibrary(config.assetsUrl);
    this.facing = config.player.facing;
  }

  async start(): Promise<void> {
    this.showOverlay("Loading Kenney Mini…");
    const map = MapData.parse((await (await fetch(this.config.mapUrl)).json()).map_data);
    this.walk = Walkability.fromMap(map);
    this.view = new WorldView(this.root);
    await this.view.addMap(map, this.library);

    const start = this.walk.canOccupy(this.config.player.x, this.config.player.z) ? this.config.player : { ...this.config.player, ...map.spawn };
    this.self = await Avatar.create(this.library, start, false);
    this.view.add(this.self.root);
    this.view.follow(this.self.position, 0, true);

    this.listenForPointer();
    this.connect();
    this.hideOverlay();
    this.root.dataset.ready = "true";
    this.root.dataset.selfCell = cellOf(start);
    requestAnimationFrame((t) => this.frame(t));
  }

  private connect(): void {
    this.cable.onUnauthorized = () => this.evicted();
    this.subscription = this.cable.subscribe(
      { channel: "Kenneymini::MapChannel", map_id: this.config.mapId },
      {
        received: (msg) => this.receive(msg),
        rejected: () => this.evicted(),
      },
    );
    this.cable.connect();
    // Leave the map as soon as the page goes away, so others see us go immediately.
    window.addEventListener("pagehide", () => this.cable.close());
    window.setInterval(() => this.subscription.perform("heartbeat"), HEARTBEAT_MS);
  }

  private receive(msg: Record<string, unknown>): void {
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
        break;
    }
  }

  private setRoster(next: Roster): void {
    this.roster = next;
    this.rosterPanel.render(next.players(), this.config.username);
    this.syncAvatars();
  }

  private syncAvatars(): void {
    for (const p of this.roster.players()) {
      if (this.isSelf(p.username)) continue;
      const key = p.username.toLowerCase();
      const avatar = this.avatars.get(key);
      if (avatar) avatar.setState(p.x, p.z, p.facing);
      else if (!this.pendingAvatars.has(key)) this.addAvatar(key, p);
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
    this.moveSelf(dt, now);
    for (const avatar of this.avatars.values()) avatar.update(dt);
    this.self.update(dt);
    this.view.follow(this.self.position, dt);
    this.view.render();
    requestAnimationFrame((t) => this.frame(t));
  }

  private moveSelf(dt: number, now: number): void {
    const from = this.self.position;
    let dir = keysToWorldDirection(this.keyboard.keys);
    if (dir.x !== 0 || dir.z !== 0) this.clickTarget = null;
    else if (this.clickTarget) {
      dir = towards(from, this.clickTarget) ?? { x: 0, z: 0 };
      if (dir.x === 0 && dir.z === 0) this.clickTarget = null;
    }

    const to = advance(from, dir, dt, this.walk);
    const moved = to.x !== from.x || to.z !== from.z;
    if (moved) this.facing = facingFor(dir);
    else if (this.clickTarget) this.clickTarget = null; // blocked: give up
    this.self.setState(to.x, to.z, this.facing);
    this.self.setMoving(moved);

    const [reporter, report] = this.reporter.observe(to, this.facing, now);
    this.reporter = reporter;
    if (report) {
      this.subscription.perform("move", { ...report });
      this.root.dataset.selfCell = cellOf(report);
      this.setRoster(this.roster.moved(this.config.username, report.x, report.z, report.facing));
    }
  }

  private listenForPointer(): void {
    this.view.canvas.addEventListener("click", (e) => {
      const at = this.view.groundAt(e.clientX, e.clientY);
      if (at) this.clickTarget = { x: Math.round(at.x), z: Math.round(at.z) };
    });
    this.view.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.view.zoomBy(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
  }

  private isSelf(username: string): boolean {
    return username.toLowerCase() === this.config.username.toLowerCase();
  }

  private evicted(): void {
    this.cable.close();
    this.showOverlay(
      `Someone else is using the name ${this.config.username} now. <a href="/">Back to Mingle Town</a>`,
    );
  }

  private showOverlay(html: string): void {
    this.overlay.innerHTML = html;
    this.overlay.hidden = false;
  }

  private hideOverlay(): void {
    this.overlay.hidden = true;
  }
}
