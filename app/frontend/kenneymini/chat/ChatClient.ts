import type { CableClient, Subscription } from "../../framework/cable/CableClient";
import type { ChatMessage, RoomSummary } from "./core/types";

export interface ChatEvents {
  rooms(rooms: RoomSummary[], dmLocked: boolean): void;
  room(room: RoomSummary): void;
  history(room: string, messages: ChatMessage[], more: boolean): void;
  message(message: ChatMessage): void;
  error(room: string, reason: string): void;
}

/** Kenneymini::ChatChannel over the shared cable. */
export class ChatClient {
  private readonly sub: Subscription;

  constructor(cable: CableClient, mapSlug: string, events: ChatEvents) {
    this.sub = cable.subscribe({ channel: "Kenneymini::ChatChannel", map: mapSlug }, {
      received: (m) => {
        switch (m.type) {
          case "rooms": return events.rooms(m.rooms as RoomSummary[], Boolean(m.dm_locked));
          case "room": return events.room(m.room as RoomSummary);
          case "history": return events.history(String(m.room), m.messages as ChatMessage[], Boolean(m.more));
          case "message": return events.message(m.message as ChatMessage);
          case "error": return events.error(String(m.room), String(m.reason));
        }
      },
    });
  }

  history(room: string, before?: number): void {
    this.sub.perform("history", { room, before: before ?? null });
  }
  post(room: string, body: string): void {
    this.sub.perform("post", { room, body });
  }
  read(room: string, id: number): void {
    this.sub.perform("read", { room, id });
  }
  joinCall(token: string): void {
    this.sub.perform("join_call", { token });
  }
  leaveCall(): void {
    this.sub.perform("leave_call");
  }
}
