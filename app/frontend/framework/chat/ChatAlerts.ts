import type { SpeakerOutput } from "../media/SpeakerOutput";
import type { ChatMessage } from "./core/types";

// One switch for every world's chat (a world's Settings section shows it); the key predates the second world.
const NOTIFY_KEY = "km:dm-notifications";

/**
 * Attention for DMs you aren't looking at: a chime, plus a browser
 * notification while the tab is in the background *if the user turned that on*.
 * The app never asks for notification permission by itself: only the user's
 * toggle does.
 */
export class ChatAlerts {
  /** worldName: shown in notifications, e.g. "Kenney Tiny". */
  constructor(private readonly speaker: SpeakerOutput, private readonly worldName: string) {}

  static get supported(): boolean {
    return typeof Notification !== "undefined";
  }

  /**
   * The user's choice for this browser (set in a world's section of the
   * Settings page; every world's chat shares it), and permission granted.
   */
  static get notificationsOn(): boolean {
    try {
      return ChatAlerts.supported && Notification.permission === "granted" && localStorage.getItem(NOTIFY_KEY) === "on";
    } catch {
      return false;
    }
  }

  static get permissionBlocked(): boolean {
    return ChatAlerts.supported && Notification.permission === "denied";
  }

  /** Called from the user's switch on the Settings page. Returns whether notifications are now on. */
  static async setNotifications(on: boolean): Promise<boolean> {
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
    if (document.visibilityState === "hidden" && ChatAlerts.notificationsOn) {
      const n = new Notification(`${message.author} (${this.worldName})`, { body: message.body.slice(0, 140), tag: message.room });
      n.onclick = () => {
        window.focus();
        onOpen();
        n.close();
      };
    }
  }
}
