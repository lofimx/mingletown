import "../framework/ui/ui.css";
import "../mingletown/mingletown.css";

// The Mingle Town shell is server-rendered; this only dismisses the loading screen.
window.addEventListener("load", () => {
  document.getElementById("mt-loading")?.classList.add("mt-loading--done");
});
