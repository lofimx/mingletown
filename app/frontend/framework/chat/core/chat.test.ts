import { describe, expect, it } from "vitest";
import { ChatRooms } from "./ChatRooms";
import { completeMention, mentionAt } from "./MentionQuery";
import { segments } from "./MessageText";
import { dmKey } from "./RoomKey";
import { Thread } from "./Thread";
import type { ChatMessage, RoomSummary } from "./types";

const room = (key: string, kind: RoomSummary["kind"], extra: Partial<RoomSummary> = {}): RoomSummary => ({
  key, kind, title: key, unread: 0, mention: false, last_id: null, last_at: null, writable: true, archived: false, started_at: null, ...extra,
});
let nextId = 1;
const msg = (roomKey: string, author: string, body = "hi", mentions: string[] = []): ChatMessage => ({
  id: nextId++, room: roomKey, author, body, mentions, at: new Date(2026, 11, 15, 12, 0, nextId).toISOString(),
});

describe("dmKey", () => {
  it("matches the server's sorted lowercase keys", () => {
    expect(dmKey("Bob", "alice")).toBe("dm:alice|bob");
  });
});

describe("ChatRooms", () => {
  const base = ChatRooms.from([room("space:1", "space"), room("map:plaza", "map")], "Alice");

  it("counts unread messages from others in rooms you aren't viewing", () => {
    const r = base.receive(msg("space:1", "Bob"), null).receive(msg("space:1", "Bob"), null);
    expect(r.get("space:1")?.unread).toBe(2);
    expect(r.totalUnread).toBe(2);
  });

  it("doesn't count your own messages or the room you're viewing", () => {
    const r = base.receive(msg("space:1", "alice"), null).receive(msg("space:1", "Bob"), "space:1");
    expect(r.get("space:1")?.unread).toBe(0);
  });

  it("flags unseen mentions of you", () => {
    const r = base.receive(msg("space:1", "Bob", "hey @alice", ["alice"]), null);
    expect(r.get("space:1")?.mention).toBe(true);
    expect(r.anyMention).toBe(true);
    expect(r.markRead("space:1").anyMention).toBe(false);
  });

  it("adds a DM room when someone new messages you, titled after them", () => {
    const r = base.receive(msg(dmKey("alice", "Carol"), "Carol"), null);
    expect(r.get("dm:alice|carol")).toMatchObject({ title: "Carol", unread: 1, kind: "dm" });
  });

  it("ignores messages for unknown non-DM rooms", () => {
    expect(base.receive(msg("map:elsewhere", "Bob"), null)).toBe(base);
  });

  it("groups rooms: world then map; DMs newest first; active calls before archives", () => {
    const r = base
      .ensureDm("dm:alice|bob", "Bob")
      .ensureDm("dm:alice|carol", "Carol")
      .receive(msg("dm:alice|bob", "Bob"), null)
      .upsert(room("call:old", "call", { archived: true, started_at: "2026-12-15T09:00:00Z" }))
      .upsert(room("call:new", "call", { started_at: "2026-12-15T08:00:00Z" }));
    const s = r.sections();
    expect(s.rooms.map((x) => x.key)).toEqual(["space:1", "map:plaza"]);
    expect(s.dms.map((x) => x.key)).toEqual(["dm:alice|bob", "dm:alice|carol"]);
    expect(s.calls.map((x) => x.key)).toEqual(["call:new", "call:old"]);
  });
});

describe("Thread", () => {
  it("merges pages and live messages in id order without duplicates", () => {
    const [a, b, c] = [msg("space:1", "Bob"), msg("space:1", "Bob"), msg("space:1", "Bob")];
    const t = Thread.empty().withPage([b, c], true).withMessage(c).withPage([a, b], false);
    expect(t.messages.map((m) => m.id)).toEqual([a.id, b.id, c.id]);
    expect(t.more).toBe(false);
    expect(t.oldestId).toBe(a.id);
    expect(t.newestId).toBe(c.id);
  });
});

describe("segments", () => {
  it("only treats server-recorded names as mentions when given", () => {
    expect(segments("hi @Bob and @ghost", ["bob"])).toEqual([{ text: "hi " }, { mention: "Bob" }, { text: " and @ghost" }]);
  });

  it("splits out @mentions and leaves everything else as text", () => {
    expect(segments("hi @Bob, mail a@b.com or @carol")).toEqual([
      { text: "hi " }, { mention: "Bob" }, { text: ", mail a@b.com or " }, { mention: "carol" },
    ]);
  });
});

describe("mentionAt / completeMention", () => {
  it("finds the @partial at the caret", () => {
    expect(mentionAt("hello @al", 9)).toEqual({ start: 6, query: "al" });
    expect(mentionAt("@", 1)).toEqual({ start: 0, query: "" });
  });

  it("ignores emails and text without @", () => {
    expect(mentionAt("me@ex", 5)).toBeNull();
    expect(mentionAt("hello", 5)).toBeNull();
  });

  it("completes the name and moves the caret after it", () => {
    expect(completeMention("hi @al how", 6, "Alice")).toEqual({ text: "hi @Alice how", caret: 10 });
    expect(completeMention("@b", 2, "Bob")).toEqual({ text: "@Bob ", caret: 5 });
  });
});
