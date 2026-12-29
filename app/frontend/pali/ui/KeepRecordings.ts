import { KEEP_KEY, keepsRecordings } from "../speech/Ears";

/** The Settings switch for keeping recordings of what you say ([data-keep-recordings]), per browser. */
export const KeepRecordings = {
  mount(root: ParentNode = document): void {
    const button = root.querySelector<HTMLButtonElement>("[data-keep-recordings]");
    if (!button) return;
    const render = (): void => {
      const on = keepsRecordings();
      button.setAttribute("aria-checked", String(on));
      button.querySelector(".mt-switch__state")!.textContent = on ? "On" : "Off";
    };
    button.addEventListener("click", () => {
      try {
        if (keepsRecordings()) localStorage.setItem(KEEP_KEY, "off");
        else localStorage.removeItem(KEEP_KEY);
      } catch { /* no storage: it can't be switched */ }
      render();
    });
    render();
  },
};
