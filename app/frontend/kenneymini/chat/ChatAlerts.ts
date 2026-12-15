import type { SpeakerOutput } from "../../framework/media/SpeakerOutput";
import type { ChatMessage } from "./core/types";

const NOTIFY_KEY = "km:dm-notifications";

/**
 * Attention for DMs you aren't looking at: a chime, plus a browser
 * notification while the tab is in the background *if the user turned that on*.
 * The app never asks for notification permission by itself: only the user's
 * toggle does.
 */
export class ChatAlerts {
  constructor(private readonly speaker: SpeakerOutput) {}

  static get supported(): boolean {
    return typeof Notification !== "undefined";
  }

  get notificationsOn(): boolean {
    try {
      return ChatAlerts.supported && Notification.permission === "granted" && localStorage.getItem(NOTIFY_KEY) === "on";
    } catch {
      return false;
    }
  }

  get permissionBlocked(): boolean {
    return ChatAlerts.supported && Notification.permission === "denied";
  }

  /** Called from the user's toggle. Returns whether notifications are now on. */
  async setNotifications(on: boolean): Promise<boolean> {
    if (on && ChatAlerts.supported && Notification.permission === "default") await Notification.requestPermission();
    const enabled = on && ChatAlerts.supported && Notification.permission === "granted";
    try {
      localStorage.setItem(NOTIFY_KEY, enabled ? "on" : "off");
    } catch {
      // not persisted
    }
    return enabled;
  }

  dmArrived(message: ChatMessage, onOpen: () => void): void {
    void this.speaker.playNotification();
    if (document.visibilityState === "hidden" && this.notificationsOn) {
      const n = new Notification(`${message.author} (Kenney Mini)`, { body: message.body.slice(0, 140), tag: message.room });
      n.onclick = () => {
        window.focus();
        onOpen();
        n.close();
      };
    }
  }
}
