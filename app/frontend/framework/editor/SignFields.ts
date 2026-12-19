/** What a sign says, and whether visitors can write on it (Framework::SignText). */
export interface SignSpec {
  readonly text: string;
  readonly dynamic: boolean;
}

export const SIGN_MAX_CHARS = 500;

/**
 * A sign's fields in a map editor's inspector: a labelled text box for what
 * it says (saved when it loses focus) and a switch for whether visitors can
 * write on it. Class names take the world's prefix ("kt", "km").
 */
export function signFields(prefix: string, name: string, sign: SignSpec, focusKey: string, onChange: (sign: SignSpec) => void): HTMLElement {
  const box = document.createElement("div");
  box.className = `${prefix}-editor__sign`;

  const id = `${prefix}-sign-${focusKey}`;
  const label = document.createElement("label");
  label.htmlFor = id;
  label.textContent = `What the ${name.toLowerCase()} says`;
  const text = document.createElement("textarea");
  text.id = id;
  text.className = `${prefix}-editor__sign-text`;
  text.rows = 3;
  text.maxLength = SIGN_MAX_CHARS;
  text.value = sign.text;
  text.dataset.focusKey = `${focusKey}-text`;
  text.addEventListener("change", () => onChange({ ...sign, text: text.value }));

  const dynamic = document.createElement("button");
  dynamic.type = "button";
  dynamic.className = `${prefix}-editor__btn ${prefix}-editor__btn--small`;
  dynamic.textContent = "Visitors can write on it";
  dynamic.setAttribute("role", "switch");
  dynamic.setAttribute("aria-checked", String(sign.dynamic));
  dynamic.setAttribute("aria-label", `Visitors can write on the ${name.toLowerCase()}`);
  dynamic.dataset.focusKey = `${focusKey}-dynamic`;
  dynamic.addEventListener("click", () => onChange({ text: text.value, dynamic: !sign.dynamic }));

  box.append(label, text, dynamic);
  return box;
}
