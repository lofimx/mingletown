import type { CableClient } from "../cable/CableClient";
import { icon, type IconName } from "../ui/icons";
import { syncKeyed } from "../ui/KeyedList";
import { Autocomplete, fetchNamesFrom, type NameFetcher } from "./Autocomplete";
import { ChatAlerts } from "./ChatAlerts";
import { ChatClient } from "./ChatClient";
import { ChatRooms } from "./core/ChatRooms";
import { completeMention, mentionAt } from "./core/MentionQuery";
import { segments } from "./core/MessageText";
import { dmKey } from "./core/RoomKey";
import { Thread } from "./core/Thread";
import type { ChatMessage, RoomSummary } from "./core/types";

type View = "list" | "new" | "room";

export interface ChatConfig {
  readonly username: string;
  readonly mapId: number;
  /** The world's chat channel, e.g. "Kenneytiny::ChatChannel". */
  readonly channel: string;
  /** The world's @name autocomplete endpoint, e.g. "/kenneytiny/names". */
  readonly namesUrl: string;
}

const SECTION_TITLES = { rooms: "Rooms", dms: "Direct messages", calls: "Calls" } as const;

/**
 * Slack/Gather-style chat: a toggle button with an unread badge, and a panel
 * (right-hand side on desktop, full-screen sheet on phones) with a room list,
 * a "New message" picker (@name, autocompleted) and a room view with history
 * paging and an @mention-aware composer.
 */
export class ChatPanel {
  readonly button: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private quietTimer = 0;
  private readonly client: ChatClient;
  private rooms: ChatRooms;
  private readonly threads = new Map<string, Thread>();
  private view: View = "list";
  private current: string | null = null;
  private isOpen = false;
  private dmLocked = false;
  private callToken: string | null = null;
  private lastMarked = new Map<string, number>();

  // Panel parts
  private readonly title: HTMLElement;
  private readonly back: HTMLButtonElement;
  private readonly listView: HTMLElement;
  private readonly newView: HTMLElement;
  private readonly roomView: HTMLElement;
  private readonly sections: Record<keyof typeof SECTION_TITLES, { box: HTMLElement; list: HTMLUListElement }>;
  private readonly lockBanner: HTMLElement;
  private readonly log: HTMLOListElement;
  private readonly loadMore: HTMLButtonElement;
  private readonly composer: HTMLFormElement;
  private readonly input: HTMLTextAreaElement;
  private readonly readOnly: HTMLElement;
  private readonly status: HTMLElement;

  private readonly names: NameFetcher;

  /** root: the world's game element (gets mt-chat-open while the panel is open). */
  constructor(
    private readonly root: HTMLElement,
    hudSlot: HTMLElement,
    private readonly config: ChatConfig,
    cable: CableClient,
    private readonly alerts: ChatAlerts,
  ) {
    this.rooms = ChatRooms.from([], config.username);
    this.names = fetchNamesFrom(config.namesUrl);

    this.button = button("mt-chat-button", "", "chat");
    this.button.setAttribute("aria-controls", "mt-chat");
    this.button.setAttribute("aria-expanded", "false");
    this.button.dataset.testid = "chat-button";
    const badge = document.createElement("span");
    badge.className = "mt-chat-badge";
    badge.hidden = true;
    this.button.append(badge);
    this.button.addEventListener("click", () => this.toggle());
    hudSlot.prepend(this.button);

    this.panel = el("section", "mt-chat");
    this.panel.id = "mt-chat";
    this.panel.hidden = true;
    this.panel.dataset.capturesKeys = "";
    this.panel.setAttribute("aria-label", "Chat");

    const header = el("header", "mt-chat__header");
    this.back = button("mt-chat__icon-button", "Back to rooms", "back");
    this.back.addEventListener("click", () => this.show("list"));
    this.title = el("h2", "mt-chat__title", "Chat");
    this.title.tabIndex = -1;
    const close = button("mt-chat__icon-button", "Close chat", "close");
    close.addEventListener("click", () => this.toggle(false));
    header.append(this.back, this.title, close);

    // Room list
    this.listView = el("div", "mt-chat__list");
    this.lockBanner = el("p", "mt-chat__notice", "Direct messages for this name belong to another browser. Set a password in Account settings to keep a name's messages yours.");
    this.lockBanner.hidden = true;
    const newMessage = button("mt-chat__new", "", "plus");
    newMessage.append(text("New message"));
    newMessage.addEventListener("click", () => this.show("new"));
    this.sections = {} as typeof this.sections;
    this.listView.append(this.lockBanner, newMessage);
    for (const key of ["rooms", "dms", "calls"] as const) {
      const box = el("div", "mt-chat__section");
      box.dataset.section = key;
      const list = document.createElement("ul");
      box.append(el("h3", undefined, SECTION_TITLES[key]), list);
      this.sections[key] = { box, list };
      this.listView.append(box);
    }

    // New message (pick a recipient)
    this.newView = el("div", "mt-chat__newview");
    const to = document.createElement("input");
    to.type = "text";
    to.placeholder = "@name";
    to.autocomplete = "off";
    to.setAttribute("aria-label", "Send a direct message to");
    const hint = el("p", "mt-chat__hint", "Type @ and a name. Suggestions include people who are offline.");
    const toLabel = el("label", "mt-chat__to");
    toLabel.append(text("To"), to);
    this.newView.append(toLabel, hint);
    const toComplete = new Autocomplete(to, () => {
      const m = /^@?([A-Za-z0-9_-]{0,20})$/.exec(to.value.trim());
      return m ? m[1] : null;
    }, (name) => {
      to.value = "";
      this.openDm(name);
    }, this.names);
    to.addEventListener("keydown", (e) => {
      toComplete.handleKey(e);
    });

    // Room view
    this.roomView = el("div", "mt-chat__room");
    this.loadMore = button("mt-chat__more", "", null);
    this.loadMore.append(text("Load earlier messages"));
    this.loadMore.addEventListener("click", () => {
      const thread = this.current ? this.threads.get(this.current) : undefined;
      if (this.current && thread?.oldestId) this.client.history(this.current, thread.oldestId);
    });
    this.log = document.createElement("ol");
    this.log.className = "mt-chat__log";
    this.log.setAttribute("role", "log");
    this.log.setAttribute("aria-live", "polite");
    this.composer = document.createElement("form");
    this.composer.className = "mt-chat__composer";
    this.input = document.createElement("textarea");
    this.input.rows = 1;
    this.input.maxLength = 2000;
    this.input.setAttribute("aria-label", "Message");
    this.input.placeholder = "Message…  (@ to mention)";
    const send = button("mt-chat__icon-button mt-chat__send", "Send", "send");
    send.type = "submit";
    this.composer.append(this.input, send);
    this.readOnly = el("p", "mt-chat__notice", "This call has ended. Its chat is a read-only archive.");
    this.readOnly.hidden = true;
    this.status = el("p", "mt-chat__status");
    this.status.setAttribute("role", "status");
    this.roomView.append(this.loadMore, this.log, this.readOnly, this.status, this.composer);

    const mention = new Autocomplete(this.input, () => mentionAt(this.input.value, this.input.selectionStart ?? 0)?.query ?? null, (name) => {
      const next = completeMention(this.input.value, this.input.selectionStart ?? 0, name);
      this.input.value = next.text;
      this.input.setSelectionRange(next.caret, next.caret);
      this.input.focus();
    }, this.names);
    this.input.addEventListener("keydown", (e) => {
      if (mention.handleKey(e)) return;
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        this.composer.requestSubmit();
      }
    });
    this.composer.addEventListener("submit", (e) => {
      e.preventDefault();
      const body = this.input.value.trim();
      if (!body || !this.current) return;
      this.client.post(this.current, body);
      this.input.value = "";
    });

    this.panel.append(header, this.listView, this.newView, this.roomView);
    root.append(this.panel);
    this.panel.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        if (this.view === "list") this.toggle(false);
        else this.show("list");
      }
    });
    document.addEventListener("visibilitychange", () => this.markCurrentRead());

    this.client = new ChatClient(cable, config.channel, config.mapId, {
      rooms: (rooms, dmLocked) => {
        this.rooms = ChatRooms.from(rooms, config.username);
        this.dmLocked = dmLocked;
        this.render();
      },
      room: (room) => {
        this.rooms = this.rooms.upsert(room);
        this.render();
      },
      history: (room, messages, more) => {
        this.threads.set(room, (this.threads.get(room) ?? Thread.empty()).withPage(messages, more));
        if (room === this.current) {
          this.quietLog();
          this.renderLog(true);
        }
      },
      message: (message) => this.receive(message),
      error: (room, reason) => {
        if (room === this.current) this.status.textContent = `Couldn't send: ${reason}.`;
      },
    });
    this.show("list");
  }

  /** Joins (or leaves, with null) the current click-to-call group's chat thread. */
  setCallThread(token: string | null): void {
    if (token === this.callToken) return;
    if (token) this.client.joinCall(token);
    else this.client.leaveCall();
    this.callToken = token;
  }

  toggle(open = !this.isOpen): void {
    this.isOpen = open;
    this.panel.hidden = !open;
    this.button.setAttribute("aria-expanded", String(open));
    this.root.classList.toggle("mt-chat-open", open);
    if (open) {
      this.title.focus();
      this.markCurrentRead();
    } else {
      this.button.focus();
    }
  }

  openRoom(key: string): void {
    this.current = key;
    this.status.textContent = "";
    if (!this.threads.get(key)?.loaded) this.client.history(key);
    this.show("room");
    this.quietLog();
    this.renderLog(true);
    this.markCurrentRead();
    this.input.focus();
  }

  private openDm(name: string): void {
    const key = dmKey(this.config.username, name);
    this.rooms = this.rooms.ensureDm(key, name);
    this.render();
    this.openRoom(key);
  }

  private receive(message: ChatMessage): void {
    const viewing = this.isOpen && this.view === "room" && document.visibilityState === "visible" ? this.current : null;
    this.rooms = this.rooms.receive(message, viewing);
    const thread = this.threads.get(message.room);
    if (thread?.loaded) this.threads.set(message.room, thread.withMessage(message));
    const own = message.author.toLowerCase() === this.config.username.toLowerCase();
    if (!own && message.room.startsWith("dm:") && viewing !== message.room) {
      this.alerts.dmArrived(message, () => {
        this.toggle(true);
        this.openRoom(message.room);
      });
    }
    if (message.room === this.current) {
      this.renderLog(false);
      this.markCurrentRead();
    }
    this.render();
  }

  private markCurrentRead(): void {
    if (!this.isOpen || this.view !== "room" || !this.current || document.visibilityState !== "visible") return;
    const newest = this.threads.get(this.current)?.newestId ?? this.rooms.get(this.current)?.last_id ?? null;
    if (newest && newest > (this.lastMarked.get(this.current) ?? 0)) {
      this.lastMarked.set(this.current, newest);
      this.client.read(this.current, newest);
    }
    this.rooms = this.rooms.markRead(this.current);
    this.render();
  }

  private show(view: View): void {
    this.view = view;
    this.panel.dataset.view = view;
    this.listView.hidden = view !== "list";
    this.newView.hidden = view !== "new";
    this.roomView.hidden = view !== "room";
    this.back.hidden = view === "list";
    if (view === "list") this.current = null;
    if (view === "new") this.newView.querySelector("input")?.focus();
    this.render();
  }

  private render(): void {
    const total = this.rooms.totalUnread;
    const badge = this.button.querySelector<HTMLElement>(".mt-chat-badge")!;
    badge.hidden = total === 0 && !this.rooms.anyMention;
    badge.textContent = this.rooms.anyMention ? `@${total || ""}` : String(total);
    badge.classList.toggle("mt-chat-badge--mention", this.rooms.anyMention);
    this.button.setAttribute("aria-label", total ? `Chat, ${total} unread${this.rooms.anyMention ? ", mentions you" : ""}` : "Chat");

    const room = this.current ? this.rooms.get(this.current) : undefined;
    this.title.textContent = this.view === "room" ? (room?.title ?? "Chat") : this.view === "new" ? "New message" : "Chat";
    this.lockBanner.hidden = !this.dmLocked;

    const sections = this.rooms.sections();
    for (const key of ["rooms", "dms", "calls"] as const) {
      const { box, list } = this.sections[key];
      box.hidden = sections[key].length === 0;
      syncKeyed(list, sections[key], (r) => r.key, (r) => this.roomItem(r), (li, r) => this.updateRoomItem(li, r));
    }

    if (this.view === "room") {
      const writable = room ? room.writable : true;
      this.composer.hidden = !writable;
      this.readOnly.hidden = writable;
      this.input.setAttribute("aria-label", `Message ${room?.title ?? ""}`.trim());
    }
  }

  private roomItem(room: RoomSummary): HTMLElement {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mt-chat__room-item";
    b.dataset.room = room.key;
    b.append(el("span", "mt-chat__room-title"), el("span", "mt-chat-badge"));
    b.addEventListener("click", () => this.openRoom(room.key));
    li.append(b);
    return li;
  }

  private updateRoomItem(li: HTMLElement, room: RoomSummary): void {
    const b = li.querySelector("button")!;
    const title = room.archived ? `${room.title} (ended)` : room.title;
    b.querySelector(".mt-chat__room-title")!.textContent = title;
    const badge = b.querySelector<HTMLElement>(".mt-chat-badge")!;
    badge.hidden = room.unread === 0 && !room.mention;
    badge.textContent = room.mention ? `@${room.unread || ""}` : String(room.unread);
    badge.classList.toggle("mt-chat-badge--mention", room.mention);
    b.setAttribute("aria-label", [title, room.unread ? `${room.unread} unread` : "", room.mention ? "mentions you" : ""].filter(Boolean).join(", "));
  }

  /**
   * The log is a polite live region so new messages are read out. Switching
   * rooms or loading history would read out the whole page, so silence it
   * briefly while that settles.
   */
  private quietLog(): void {
    this.log.setAttribute("aria-live", "off");
    window.clearTimeout(this.quietTimer);
    this.quietTimer = window.setTimeout(() => this.log.setAttribute("aria-live", "polite"), 1000);
  }

  /** Renders the current room's messages; keeps you at the bottom if you were there. */
  private renderLog(jumpToEnd: boolean): void {
    const thread = this.current ? (this.threads.get(this.current) ?? Thread.empty()) : Thread.empty();
    const scroller = this.log;
    const atBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 40;
    const fromBottom = scroller.scrollHeight - scroller.scrollTop;
    syncKeyed(scroller, thread.messages, (m) => String(m.id), (m) => this.messageItem(m));
    this.loadMore.hidden = !thread.more;
    if (jumpToEnd || atBottom) scroller.scrollTop = scroller.scrollHeight;
    else scroller.scrollTop = scroller.scrollHeight - fromBottom;
  }

  private messageItem(m: ChatMessage): HTMLElement {
    const li = document.createElement("li");
    li.className = "mt-chat__message";
    li.dataset.author = m.author;
    if (m.author.toLowerCase() === this.config.username.toLowerCase()) li.classList.add("mt-chat__message--own");
    if (m.mentions.includes(this.config.username.toLowerCase())) li.classList.add("mt-chat__message--mentions-me");
    const meta = el("div", "mt-chat__meta");
    meta.append(el("strong", undefined, m.author), timeEl(m.at));
    const body = el("p", "mt-chat__body");
    for (const seg of segments(m.body, m.mentions)) {
      body.append("mention" in seg ? el("span", "mt-chat__mention", `@${seg.mention}`) : document.createTextNode(seg.text));
    }
    li.append(meta, body);
    return li;
  }
}

function el(tag: string, className?: string, content?: string): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function text(content: string): HTMLElement {
  return el("span", undefined, content);
}

/** A button with a framework icon (label it, not the icon). */
function button(className: string, label: string, iconName: IconName | null): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = className;
  if (label) {
    b.setAttribute("aria-label", label);
    b.title = label;
  }
  if (iconName) b.append(icon(iconName, "mt-chat__icon"));
  return b;
}

function timeEl(iso: string): HTMLElement {
  const t = document.createElement("time");
  t.dateTime = iso;
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  t.textContent = sameDay ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return t;
}
