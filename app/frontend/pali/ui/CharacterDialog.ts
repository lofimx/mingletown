import type { Stage, Studio } from "../render/Studio";
import { Tabs } from "./Tabs";

export type CharacterTab = "character" | "bag" | "quests" | "merveilles";

/**
 * The Character Screen (its markup is the page's, maps/show): you, in 3D;
 * your bag; your quests; your merveilles. The button with your character opens it, and so do
 * the menu and the HUD's hint, on the tab they're about.
 */
export class CharacterDialog {
  private readonly tabs: Tabs;
  private readonly stage: Stage | null;
  private posed = false;

  /** A tab was shown: its panel's id. */
  onShow: (panel: string) => void = () => {};

  constructor(readonly dialog: HTMLDialogElement, studio: Studio | null, private readonly model: string) {
    this.tabs = new Tabs(dialog.querySelector<HTMLElement>("[role=tablist]")!);
    const canvas = dialog.querySelector<HTMLCanvasElement>("[data-character-stage]")!;
    this.stage = studio?.stage(canvas) ?? null;
    this.tabs.onShow = (panel) => {
      this.stage?.resume();
      this.onShow(panel);
    };
    dialog.querySelector("[data-close]")?.addEventListener("click", () => dialog.close());
  }

  open(tab: CharacterTab = "character"): void {
    if (!this.dialog.open) this.dialog.showModal();
    this.tabs.show(`pl-character-${tab}`);
    if (!this.posed) {
      this.posed = true;
      void this.stage?.put(this.model, { spin: true }).then((there) => { this.dialog.dataset.live = String(there); });
    }
    this.stage?.resume();
  }
}
