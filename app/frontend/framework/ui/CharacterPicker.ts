/**
 * Character picker: the first pick selects, picking the selected character
 * again joins (submits the form). Works for clicks and taps on the card, and
 * Space on the focused, already-selected radio. Enter submits natively.
 *
 * Radios don't fire `change` when re-picked, and their `checked` state has
 * already flipped by the time `click` runs, so we remember the last value.
 * Chrome fires no `click` at all for Space on an already-checked radio, so
 * Space is handled as a key: armed on keydown if it was already selected,
 * confirmed on keyup.
 */
export class CharacterPicker {
  private current: string | null;
  private spaceArmed = false;

  constructor(private readonly form: HTMLFormElement) {
    this.current = this.checkedValue();
    form.addEventListener("click", (e) => this.picked(e.target));
    form.addEventListener("change", () => (this.current = this.checkedValue()));
    form.addEventListener("keydown", (e) => {
      if (e.key === " ") this.spaceArmed = isCharacter(e.target) && e.target.checked && e.target.value === this.current;
    });
    form.addEventListener("keyup", (e) => {
      if (e.key !== " " || !this.spaceArmed) return;
      this.spaceArmed = false;
      this.form.requestSubmit();
    });
  }

  static start(doc: Document = document): CharacterPicker | null {
    const form = doc.querySelector<HTMLFormElement>("form[data-character-picker]");
    return form ? new CharacterPicker(form) : null;
  }

  private picked(target: EventTarget | null): void {
    if (!isCharacter(target)) return;
    if (this.spaceArmed) return; // Space is handled on keyup (some browsers also click)
    if (target.value === this.current) this.form.requestSubmit();
    else this.current = target.value;
  }

  private checkedValue(): string | null {
    return this.form.querySelector<HTMLInputElement>("input[name=character]:checked")?.value ?? null;
  }
}

function isCharacter(target: EventTarget | null): target is HTMLInputElement {
  return target instanceof HTMLInputElement && target.type === "radio" && target.name === "character";
}
