import "../framework/ui/ui.css";
import "../framework/media/media.css";
import "../kenneymini/kenneymini.css";
import "../kenneymini/editor/editor.css";
import { MapEditor, type EditorConfig } from "../kenneymini/editor/MapEditor";

const root = document.getElementById("km-editor");
const data = document.getElementById("km-editor-data");
if (root && data) {
  const editor = new MapEditor(root, JSON.parse(data.textContent!) as EditorConfig);
  editor.start().catch((error: unknown) => {
    console.error("[Kenneymini editor] failed to start", error);
    const overlay = root.querySelector<HTMLElement>("[data-editor-overlay]")!;
    overlay.textContent = "The editor couldn't start. Your browser may not support WebGL.";
    overlay.hidden = false;
  });
}
