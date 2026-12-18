import "../framework/ui/ui.css";
import "../kenneytiny/kenneytiny.css";
import "../kenneytiny/editor/editor.css";
import { MapEditor, type EditorConfig } from "../kenneytiny/editor/MapEditor";

const root = document.getElementById("kt-editor");
const data = document.getElementById("kt-editor-data");
if (root && data) {
  const editor = new MapEditor(root, JSON.parse(data.textContent!) as EditorConfig);
  editor.start().catch((error: unknown) => {
    console.error("[Kenneytiny editor] failed to start", error);
    const overlay = root.querySelector<HTMLElement>("[data-editor-overlay]")!;
    overlay.textContent = "The editor couldn't start. Try reloading the page.";
    overlay.hidden = false;
  });
}
