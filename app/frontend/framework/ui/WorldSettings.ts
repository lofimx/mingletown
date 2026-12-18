import { ChatAlerts } from "../chat/ChatAlerts";
import { KeyboardInput } from "../input/KeyboardInput";

/**
 * A world's section of the Mingle Town Settings page ([data-world-settings]):
 * per-browser switches the world reads when it starts (W A S D walking, DM
 * notifications). Every world that offers a switch shares its setting, so
 * flipping one flips the same switch in every section on the page.
 * Safe to call more than once (each world's settings entrypoint calls it).
 */
export class WorldSettings {
  static mount(): void {
    const sections = [...document.querySelectorAll<HTMLElement>("[data-world-settings]:not([data-mounted])")];
    for (const section of sections) {
      section.dataset.mounted = "";
      section.querySelector<HTMLButtonElement>("[data-setting=letter-keys]")?.addEventListener("click", () => {
        const on = !KeyboardInput.lettersPreferred();
        KeyboardInput.saveLetters(on);
        WorldSettings.showAll("letter-keys", on);
      });
      section.querySelector<HTMLButtonElement>("[data-setting=dm-notifications]")?.addEventListener("click", async (e) => {
        const on = await ChatAlerts.setNotifications(!isOn(e.currentTarget as HTMLButtonElement));
        WorldSettings.showAll("dm-notifications", on, ChatAlerts.permissionBlocked);
      });
      const notifications = section.querySelector<HTMLElement>("[data-notifications-setting]");
      if (notifications) notifications.hidden = !ChatAlerts.supported;
    }
    if (sections.length) {
      WorldSettings.showAll("letter-keys", KeyboardInput.lettersPreferred());
      WorldSettings.showAll("dm-notifications", ChatAlerts.notificationsOn, ChatAlerts.permissionBlocked);
    }
  }

  private static showAll(setting: string, on: boolean, blocked = false): void {
    for (const toggle of document.querySelectorAll<HTMLButtonElement>(`[data-world-settings] [data-setting=${setting}]`)) {
      toggle.setAttribute("aria-checked", String(on));
      toggle.querySelector(".mt-switch__state")!.textContent = blocked ? "Blocked in browser settings" : on ? "On" : "Off";
    }
  }
}

function isOn(toggle: HTMLButtonElement): boolean {
  return toggle.getAttribute("aria-checked") === "true";
}
