import { shopTrouble, type Hung } from "../core/Library";
import { bouton, el, inFrench, sheet, statusLine } from "./sheet";

/** The bookshop's wall: what visitors drew or wrote, with their names. Yours can be taken down; an admin can take down any. */
export class GalleryDialog {
  readonly dialog: HTMLDialogElement;
  private readonly wall = el("ul", { className: "pl-shop__wall" });
  private readonly status = statusLine();
  load: () => Promise<{ drawings: readonly Hung[]; admin: boolean }> = () => Promise.reject(new Error("unavailable"));
  takeDown: (id: number) => Promise<void> = () => Promise.reject(new Error("unavailable"));

  constructor(host: HTMLElement) {
    const { dialog, heading } = sheet(host, "gallery", "Dessins de l'histoire");
    inFrench(heading, "Drawn from the story");
    this.dialog = dialog;
    dialog.append(this.status, this.wall, bouton("Fermer", "Close", () => dialog.close(), true));
  }

  async open(): Promise<void> {
    this.wall.replaceChildren();
    this.status.textContent = "Looking…";
    if (!this.dialog.open) this.dialog.showModal();
    try {
      const { drawings, admin } = await this.load();
      this.count(drawings.length);
      this.wall.replaceChildren(...drawings.map((d) => this.card(d, admin)));
    } catch (error) {
      this.status.textContent = shopTrouble(error instanceof Error ? error.message : "");
    }
  }

  private count(n: number): void {
    this.status.textContent = n === 0 ? "The wall is empty. Yours could be the first." : n === 1 ? "One picture on the wall." : `${n} pictures on the wall.`;
  }

  private card(d: Hung, admin: boolean): HTMLLIElement {
    const what = d.image ? el("img", { src: d.image, alt: d.seen, width: 400, height: 300, loading: "lazy" }) : el("blockquote", { textContent: d.words ?? "" });
    const li = el("li", {}, el("figure", {}, what, el("figcaption", { textContent: d.artist })));
    if (d.mine || admin) {
      const down = bouton("Décrocher", "Take down", () => {
        if (down.dataset.sure) return void this.remove(d, li);
        down.dataset.sure = "true"; // asked once more
        down.textContent = "Vraiment décrocher ?";
        down.title = "Really take it down?";
      }, true);
      down.setAttribute("aria-describedby", `pl-hung-${d.id}`);
      li.querySelector("figcaption")!.id = `pl-hung-${d.id}`;
      li.append(down);
    }
    return li;
  }

  private async remove(d: Hung, li: HTMLLIElement): Promise<void> {
    try {
      await this.takeDown(d.id);
      li.remove();
      this.count(this.wall.childElementCount);
      this.dialog.querySelector<HTMLButtonElement>(":scope > .pl-button")?.focus();
    } catch (error) {
      this.status.textContent = shopTrouble(error instanceof Error ? error.message : "");
    }
  }
}
