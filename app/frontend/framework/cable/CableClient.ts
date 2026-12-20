/**
 * Minimal Action Cable client shared by all worlds: one WebSocket, many
 * channel subscriptions, automatic reconnect and resubscribe.
 */
export type CableHandler = (message: Record<string, unknown>) => void;

export interface SubscriptionCallbacks {
  received: CableHandler;
  connected?: () => void;
  rejected?: () => void;
}

export class Subscription {
  /** Set when the server rejects the subscription; actions are then dropped. */
  rejected = false;

  constructor(
    private readonly client: CableClient,
    readonly identifier: string,
    readonly callbacks: SubscriptionCallbacks,
  ) {}

  perform(action: string, data: Record<string, unknown> = {}): void {
    if (this.rejected) return;
    this.client.send({ command: "message", identifier: this.identifier, data: JSON.stringify({ action, ...data }) });
  }
}

export class CableClient {
  private socket: WebSocket | null = null;
  private readonly subscriptions = new Map<string, Subscription>();
  private open = false;
  private closedForGood = false;
  onUnauthorized: () => void = () => {};
  /** The socket opened (true) or closed (false); it reconnects by itself. */
  onStatus: (open: boolean) => void = () => {};

  constructor(private readonly url = defaultUrl()) {}

  connect(): void {
    this.socket = new WebSocket(this.url, ["actioncable-v1-json", "actioncable-unsupported"]);
    this.socket.onopen = () => {
      this.open = true;
      this.onStatus(true);
      for (const sub of this.subscriptions.values()) this.sendSubscribe(sub);
    };
    this.socket.onmessage = (event) => this.dispatch(JSON.parse(event.data as string));
    this.socket.onclose = () => {
      this.open = false;
      if (!this.closedForGood) this.onStatus(false);
      if (!this.closedForGood) window.setTimeout(() => this.connect(), 2000);
    };
  }

  subscribe(params: Record<string, unknown>, callbacks: SubscriptionCallbacks): Subscription {
    const identifier = JSON.stringify(params);
    const sub = new Subscription(this, identifier, callbacks);
    this.subscriptions.set(identifier, sub);
    if (this.open) this.sendSubscribe(sub);
    return sub;
  }

  send(frame: Record<string, unknown>): void {
    if (this.open && this.socket) this.socket.send(JSON.stringify(frame));
  }

  close(): void {
    this.closedForGood = true;
    this.socket?.close();
  }

  private sendSubscribe(sub: Subscription): void {
    this.send({ command: "subscribe", identifier: sub.identifier });
  }

  private dispatch(frame: { type?: string; identifier?: string; message?: unknown; reason?: string; reconnect?: boolean }): void {
    if (frame.type === "disconnect") {
      if (frame.reason === "unauthorized") {
        this.closedForGood = true;
        this.onUnauthorized();
      }
      return;
    }
    const sub = frame.identifier ? this.subscriptions.get(frame.identifier) : undefined;
    if (!sub) return;
    if (frame.type === "confirm_subscription") sub.callbacks.connected?.();
    else if (frame.type === "reject_subscription") {
      sub.rejected = true;
      sub.callbacks.rejected?.();
    }
    else if (frame.message && typeof frame.message === "object") sub.callbacks.received(frame.message as Record<string, unknown>);
  }
}

function defaultUrl(): string {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/cable`;
}
