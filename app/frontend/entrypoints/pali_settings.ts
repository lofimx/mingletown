// Pali's section of the Mingle Town Settings page.
import "@fontsource/noto-sans/400.css";
import "../pali/ui/script-switch.css";
import { WorldSettings } from "../framework/ui/WorldSettings";
import { ScriptSwitch } from "../pali/ui/ScriptSwitch";
import { KeepRecordings } from "../pali/ui/KeepRecordings";
import { VoiceChoice } from "../pali/ui/VoiceChoice";

WorldSettings.mount();
ScriptSwitch.mount(document.querySelector<HTMLElement>("[data-world-settings=pali]") ?? document);
VoiceChoice.mount();
KeepRecordings.mount();
