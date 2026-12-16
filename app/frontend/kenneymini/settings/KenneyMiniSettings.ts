import { ChatAlerts } from "../chat/ChatAlerts";
import { KeyboardInput } from "../input/KeyboardInput";

/**
 * Kenney Mini's section of the Mingle Town Settings page: per-browser
 * switches read by the game when it starts (W A S D walking, DM notifications).
 */
export class KenneyMiniSettings {
  static mount(): void {
    const root = document.querySelector<HTMLElement>("[data-kenneymini-settings]");
    if (!root) return;

    const letters = root.querySelector<HTMLButtonElement>("[data-setting=letter-keys]")!;
    setSwitch(letters, KeyboardInput.lettersPreferred());
    letters.addEventListener("click", () => {
      const on = !isOn(letters);
      KeyboardInput.saveLetters(on);
      setSwitch(letters, on);
    });

    const notifications = root.querySelector<HTMLButtonElement>("[data-setting=dm-notifications]")!;
    root.querySelector<HTMLElement>("[data-notifications-setting]")!.hidden = !ChatAlerts.supported;
    setSwitch(notifications, ChatAlerts.notificationsOn, ChatAlerts.permissionBlocked);
    notifications.addEventListener("click", async () => {
      const on = await ChatAlerts.setNotifications(!isOn(notifications));
      setSwitch(notifications, on, ChatAlerts.permissionBlocked);
    });
  }
}

function isOn(toggle: HTMLButtonElement): boolean {
  return toggle.getAttribute("aria-checked") === "true";
}

function setSwitch(toggle: HTMLButtonElement, on: boolean, blocked = false): void {
  toggle.setAttribute("aria-checked", String(on));
  toggle.querySelector(".mt-switch__state")!.textContent = blocked ? "Blocked in browser settings" : on ? "On" : "Off";
}
