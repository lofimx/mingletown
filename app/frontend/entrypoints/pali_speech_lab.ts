// The Pali speech lab (admin only): /pali/admin/speech.
import "../pali/lab/lab.css";
import type { LabConfig } from "../pali/lab/config";
import { SpeechLab } from "../pali/lab/SpeechLab";

const root = document.getElementById("pl-lab");
if (root?.dataset.lab) void new SpeechLab(root, JSON.parse(root.dataset.lab) as LabConfig).start();
