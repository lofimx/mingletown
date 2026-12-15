import type { ChatMessage, RoomSummary } from "./types";

export interface RoomSections {
  readonly rooms: readonly RoomSummary[];
  readonly dms: readonly RoomSummary[];
  readonly calls: readonly RoomSummary[];
}

/**
 * The room list with unread counts and mention flags. Immutable: every
 * transition returns a new ChatRooms.
 */
export class ChatRooms {
  private constructor(
    private readonly byKey: ReadonlyMap<string, RoomSummary>,
    private readonly selfKey: string,
  ) {}

  static from(summaries: readonly RoomSummary[], self: string): ChatRooms {
    return new ChatRooms(new Map(summaries.map((s) => [s.key, s])), self.toLowerCase());
  }

  get(key: string): RoomSummary | undefined {
    return this.byKey.get(key);
  }

  /** Adds or replaces a room (e.g. a call thread becoming an archive). */
  upsert(summary: RoomSummary): ChatRooms {
    const next = new Map(this.byKey);
    next.set(summary.key, summary);
    return new ChatRooms(next, this.selfKey);
  }

  /** Ensures a DM room exists in the list (starting a new conversation). */
  ensureDm(key: string, title: string): ChatRooms {
    if (this.byKey.has(key)) return this;
    return this.upsert({ key, kind: "dm", title, unread: 0, mention: false, last_id: null, last_at: null, writable: true, archived: false, started_at: null });
  }

  /**
   * A new message arrived. It's unread unless it's ours or we're looking at
   * that room; it's a mention if it names us. Unknown DM rooms appear, titled
   * after the sender.
   */
  receive(message: ChatMessage, viewing: string | null): ChatRooms {
    const own = message.author.toLowerCase() === this.selfKey;
    const base = this.byKey.get(message.room) ?? this.newRoomFor(message);
    if (!base) return this;
    const unseen = !own && viewing !== message.room;
    return this.upsert({
      ...base,
      unread: unseen ? base.unread + 1 : base.unread,
      mention: base.mention || (unseen && message.mentions.includes(this.selfKey)),
      last_id: Math.max(base.last_id ?? 0, message.id),
      last_at: message.at,
    });
  }

  markRead(key: string): ChatRooms {
    const room = this.byKey.get(key);
    if (!room || (room.unread === 0 && !room.mention)) return this;
    return this.upsert({ ...room, unread: 0, mention: false });
  }

  get totalUnread(): number {
    let total = 0;
    for (const r of this.byKey.values()) total += r.unread;
    return total;
  }

  get anyMention(): boolean {
    for (const r of this.byKey.values()) if (r.mention) return true;
    return false;
  }

  /** World and map first; DMs newest first; active calls before archives, newest first. */
  sections(): RoomSections {
    const all = [...this.byKey.values()];
    const newest = (a: RoomSummary, b: RoomSummary) => (b.last_at ?? b.started_at ?? "").localeCompare(a.last_at ?? a.started_at ?? "");
    return {
      rooms: all.filter((r) => r.kind === "world").concat(all.filter((r) => r.kind === "map")),
      dms: all.filter((r) => r.kind === "dm").sort(newest),
      calls: all.filter((r) => r.kind === "call").sort((a, b) => Number(a.archived) - Number(b.archived) || newest(a, b)),
    };
  }

  private newRoomFor(message: ChatMessage): RoomSummary | null {
    if (!message.room.startsWith("dm:")) return null;
    const own = message.author.toLowerCase() === this.selfKey;
    const other = message.room.slice(3).split("|").find((k) => k !== this.selfKey) ?? message.author;
    return { key: message.room, kind: "dm", title: own ? other : message.author, unread: 0, mention: false, last_id: null, last_at: null, writable: true, archived: false, started_at: null };
  }
}
