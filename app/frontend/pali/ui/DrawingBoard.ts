import { shopTrouble, type Story } from "../core/Library";
import { type QuestOutcome } from "../core/Items";
import { Strokes } from "../core/Strokes";
import { bouton, el, inEnglish, inFrench, sheet, statusLine } from "./sheet";

const WIDTH = 800;
const HEIGHT = 600;
const PAPER = "#ffffff";
const COLOURS = [["noir", "black", "#2b211a"], ["gris", "grey", "#8b8b93"], ["blanc", "white", PAPER], ["rouge", "red", "#c62f3b"], ["orange", "orange", "#e8832a"], ["jaune", "yellow", "#f2c530"], ["vert", "green", "#4d8f3a"], ["bleu", "blue", "#2f6fb5"], ["violet", "purple", "#7a4bb5"], ["marron", "brown", "#8a5a2b"], ["rose", "pink", "#ec9dbb"]] as const;
const WIDTHS = [["fin", "thin", 0.006], ["épais", "thick", 0.02], ["très épais", "very thick", 0.06]] as const;

export interface Judged {
  readonly hung: boolean;
  readonly comment: string;
  readonly commentEnglish: string;
  readonly quest: QuestOutcome | null;
}

/**
 * The easel: draw what the story is about, by mouse, pen or finger, or say
 * it in words. Who will see it, and that it's looked at first, is said
 * before anything's sent. The drawing stays until it's hung or cleared,
 * even if the board is closed meanwhile.
 */
export class DrawingBoard {
  readonly dialog: HTMLDialogElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly words: HTMLTextAreaElement;
  private readonly status = statusLine();
  private readonly undoing: HTMLButtonElement;
  private strokes = Strokes.none;
  private colour: string = COLOURS[0][2];
  private width: number = WIDTHS[1][2];
  private busy = false;
  /** Shows it to the shop (a PNG, or words); rejects with a word for shopTrouble. */
  send: (made: { image: Blob } | { words: string }) => Promise<Judged> = () => Promise.reject(new Error("unavailable"));
  onHung: (judged: Judged) => void = () => {};

  constructor(host: HTMLElement, story: Story, artist: string) {
    const { dialog, heading } = sheet(host, "drawing", "De quoi parle l'histoire ?");
    inFrench(heading, "What is the story about?");
    this.dialog = dialog;

    this.canvas = el("canvas", { width: WIDTH, height: HEIGHT, className: "pl-shop__paper" });
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "Your drawing. It's made with a mouse, pen or finger; or write your answer below instead.");
    this.context = this.canvas.getContext("2d")!;
    this.bindPointer();

    this.undoing = bouton("Annuler", "Undo", () => this.draw(this.strokes.undo()), true);
    const clear = bouton("Recommencer", "Start again", () => this.draw(Strokes.none), true);
    this.words = el("textarea", { id: "pl-drawing-words", className: "pl-talk__input", rows: 3, maxLength: 600, lang: "fr" });

    const hang = bouton("Accrocher mon dessin", "Hang up my drawing", () => void this.hangDrawing());
    const hangWords = bouton("Accrocher mes mots", "Hang up my words", () => void this.hangWords(), true);
    dialog.append(
      el("p", { className: "pl-shop__french", lang: "fr", textContent: story.question }), inEnglish(story.question_english),
      el("p", { className: "pl-sheet__text", textContent: `What you make will hang in the bookshop with your name, ${artist}, for everyone here to see. A computer program in the cloud looks at it first. Please don't put your real name or address in it.` }),
      this.picker("Couleur", "colour", COLOURS, (c) => (this.colour = c), COLOURS[0][2]), this.picker("Trait", "line", WIDTHS, (w) => (this.width = w), WIDTHS[1][2]),
      this.canvas, el("div", { className: "pl-shop__buttons" }, hang, this.undoing, clear),
      el("div", { className: "pl-shop__form" }, el("label", { htmlFor: "pl-drawing-words", lang: "fr", title: "Or say it in words, in French if you can", textContent: "Ou dis-le avec des mots" }), this.words, hangWords),
      this.status, bouton("Fermer", "Close", () => dialog.close(), true),
    );
    this.draw(Strokes.none);
  }

  open(): void {
    this.status.textContent = "";
    if (!this.dialog.open) this.dialog.showModal();
  }

  /** Radio buttons drawn as what they choose: a colour, or a line. */
  private picker<T extends string | number>(name: string, kind: string, choices: readonly (readonly [string, string, T])[], choose: (value: T) => void, first: T): HTMLElement {
    return el("fieldset", { className: `pl-shop__swatches pl-shop__swatches--${kind}` }, el("legend", { lang: "fr", textContent: name }), ...choices.map(([label, english, value]) => {
      const radio = el("input", { type: "radio", name: `pl-drawing-${kind}`, checked: value === first });
      inFrench(radio, english).setAttribute("aria-label", label);
      radio.addEventListener("change", () => choose(value));
      const swatch = el("span", { title: `${label} (${english})` });
      if (typeof value === "string") swatch.style.setProperty("--swatch", value);
      else swatch.style.setProperty("--thick", `${Math.round(6 + Number(value) * 300)}px`);
      return el("label", {}, radio, swatch);
    }));
  }

  private bindPointer(): void {
    const at = (e: PointerEvent): [number, number] => {
      const box = this.canvas.getBoundingClientRect();
      return [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
    };
    this.canvas.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      this.draw(this.strokes.begin(this.colour, this.width, ...at(e)));
    });
    this.canvas.addEventListener("pointermove", (e) => {
      if (this.canvas.hasPointerCapture(e.pointerId)) this.draw(this.strokes.to(...at(e)));
    });
  }

  private draw(strokes: Strokes): void {
    this.strokes = strokes;
    this.undoing.disabled = strokes.empty;
    const c = this.context;
    c.fillStyle = PAPER;
    c.fillRect(0, 0, WIDTH, HEIGHT);
    c.lineCap = c.lineJoin = "round";
    for (const { colour, width, points } of strokes.all) {
      c.strokeStyle = colour;
      c.lineWidth = width * WIDTH;
      c.beginPath();
      c.moveTo(points[0][0] * WIDTH, points[0][1] * HEIGHT);
      for (const [x, y] of points.length > 1 ? points.slice(1) : points) c.lineTo(x * WIDTH, y * HEIGHT); // a dot is a line to itself
      c.stroke();
    }
  }

  private async hangDrawing(): Promise<void> {
    if (this.strokes.empty) return this.say(shopTrouble("empty"));
    const image = await new Promise<Blob | null>((made) => this.canvas.toBlob(made, "image/png"));
    if (image) await this.hang({ image });
  }

  private async hangWords(): Promise<void> {
    if (!this.words.value.trim()) return this.say(shopTrouble("empty"));
    await this.hang({ words: this.words.value });
  }

  private async hang(made: { image: Blob } | { words: string }): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.say("The shop takes a good look…");
    try {
      const judged = await this.send(made);
      this.status.replaceChildren(el("span", { className: "pl-shop__shout", lang: "fr", textContent: `« ${judged.comment} »` }), ` (${judged.commentEnglish}) `, judged.hung ? "It's on the wall!" : "It isn't on the wall yet.");
      if (!judged.hung) return;
      if ("image" in made) this.draw(Strokes.none);
      else this.words.value = "";
      this.onHung(judged);
    } catch (error) {
      this.say(shopTrouble(error instanceof Error ? error.message : ""));
    } finally {
      this.busy = false;
    }
  }

  private say(text: string): void {
    this.status.textContent = text;
  }
}
