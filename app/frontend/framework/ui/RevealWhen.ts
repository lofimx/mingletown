/**
 * Shows parts of a form only when they apply: `data-reveal-when="visibility=private access=password"`
 * shows the element only while every named radio group has that value checked
 * (names match the field's own name, so `space[access]` is `access`).
 *
 * Progressive enhancement: the server renders everything visible, so the form
 * works without JavaScript. Hidden parts use `hidden` (out of the tab order and
 * the accessibility tree) and are never disabled, so what was typed in them
 * survives switching back. `data-reveal-keep` (e.g. a field with an error)
 * is never hidden.
 */
export type FormChoices = Readonly<Record<string, string>>;

/** Whether every `name=value` pair in the spec matches the form's choices. */
export function conditionsHold(spec: string, choices: FormChoices): boolean {
  return spec.trim().split(/\s+/).every((pair) => {
    const [name, value] = pair.split("=");
    return choices[name] === value;
  });
}

/** `space[access]` → `access`; `access` → `access`. */
function fieldName(name: string): string {
  return name.match(/\[([^\]]+)\]$/)?.[1] ?? name;
}

function choicesOf(form: HTMLFormElement): FormChoices {
  const choices: Record<string, string> = {};
  for (const input of form.querySelectorAll<HTMLInputElement>("input[type=radio]:checked")) choices[fieldName(input.name)] = input.value;
  return choices;
}

export const RevealWhen = {
  mount(root: ParentNode): void {
    for (const form of root.querySelectorAll<HTMLFormElement>("form")) {
      const parts = [...form.querySelectorAll<HTMLElement>("[data-reveal-when]")];
      if (parts.length === 0) continue;
      const update = () => {
        const choices = choicesOf(form);
        for (const part of parts) part.hidden = !part.hasAttribute("data-reveal-keep") && !conditionsHold(part.dataset.revealWhen!, choices);
      };
      form.addEventListener("change", update);
      update();
    }
  },
};
