import type { ChatMessage } from "./types";

/** One room's loaded messages, oldest first, without duplicates. Immutable. */
export class Thread {
  private constructor(
    readonly messages: readonly ChatMessage[],
    /** Whether older messages exist beyond the loaded ones. */
    readonly more: boolean,
    readonly loaded: boolean,
  ) {}

  static empty(): Thread {
    return new Thread([], false, false);
  }

  /** A page of history. Pages are always older than or overlapping what we have. */
  withPage(page: readonly ChatMessage[], more: boolean): Thread {
    return new Thread(merge(this.messages, page), more, true);
  }

  withMessage(message: ChatMessage): Thread {
    return new Thread(merge(this.messages, [message]), this.more, this.loaded);
  }

  get oldestId(): number | null {
    return this.messages[0]?.id ?? null;
  }

  get newestId(): number | null {
    return this.messages.at(-1)?.id ?? null;
  }
}

function merge(a: readonly ChatMessage[], b: readonly ChatMessage[]): ChatMessage[] {
  const byId = new Map<number, ChatMessage>();
  for (const m of [...a, ...b]) byId.set(m.id, m);
  return [...byId.values()].sort((x, y) => x.id - y.id);
}
