/** A message as sent by Framework::ChatMessageRecord#as_wire. */
export interface ChatMessage {
  readonly id: number;
  readonly room: string;
  readonly author: string;
  readonly body: string;
  readonly mentions: readonly string[];
  readonly at: string;
}

/** A room-list entry as sent by Framework::ChatChannelActions#summary. */
export interface RoomSummary {
  readonly key: string;
  readonly kind: "space" | "map" | "dm" | "call";
  readonly title: string;
  readonly unread: number;
  readonly mention: boolean;
  readonly last_id: number | null;
  readonly last_at: string | null;
  readonly writable: boolean;
  readonly archived: boolean;
  readonly started_at: string | null;
}
