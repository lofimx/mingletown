import "../framework/ui/ui.css";
import "../mingletown/mingletown.css";
import { PasswordToggle } from "../framework/ui/PasswordToggle";
import { RevealWhen } from "../framework/ui/RevealWhen";

// The Mingle Town shell is server-rendered; this only dismisses the loading screen.
window.addEventListener("load", () => {
  document.getElementById("mt-loading")?.classList.add("mt-loading--done");
});

// Plain forms: show only the fields that apply, and a show/hide toggle in password fields.
RevealWhen.mount(document);
PasswordToggle.mount(document);
