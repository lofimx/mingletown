import { icon } from "./icons";

/** The field type and button name for a password that's shown or hidden. */
export function toggleState(shown: boolean): { type: "password" | "text"; label: string } {
  return shown ? { type: "text", label: "Hide password" } : { type: "password", label: "Show password" };
}

/**
 * A "Show password" button inside every `input[data-password-toggle]`, at its
 * end. Fields start hidden; each button shows or hides only its own field;
 * every field is hidden again before its form is sent, so browsers never keep
 * a shown password as plain text. The button is made here, so without
 * JavaScript the field is a plain password field. Styles: `password.css`.
 */
export const PasswordToggle = {
  mount(root: ParentNode): void {
    for (const input of root.querySelectorAll<HTMLInputElement>("input[data-password-toggle]")) {
      if (input.parentElement?.classList.contains("mt-password")) continue;
      const wrap = document.createElement("span");
      wrap.className = "mt-password";
      input.replaceWith(wrap);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "mt-password__toggle";
      button.append(icon("eye", "mt-password__shown"), icon("eye-off", "mt-password__hidden"));
      wrap.append(input, button);

      const show = (shown: boolean) => {
        const state = toggleState(shown);
        input.type = state.type;
        button.setAttribute("aria-label", state.label);
        button.title = state.label;
        wrap.classList.toggle("mt-password--shown", shown);
      };
      button.addEventListener("click", () => show(input.type === "password"));
      input.form?.addEventListener("submit", () => show(false));
      show(false);
    }
  },
};
