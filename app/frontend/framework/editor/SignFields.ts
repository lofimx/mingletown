/** A page on this site a sign links to (Framework::SignLink). */
export interface SignLinkSpec {
  readonly label: string;
  readonly path: string;
}

/**
 * What a sign says, whether visitors can write on it, and its link
 * (Framework::SignText, SignLink). Someone to talk to (an NPC) keeps only
 * its text: what they say.
 */
export interface SignSpec {
  readonly text: string;
  readonly dynamic: boolean;
  readonly link?: SignLinkSpec;
}

export const SIGN_MAX_CHARS = 500;
const LINK_MAX_CHARS = 40;

/** A saved object's "sign" (from map_data), as the editor holds it. */
export function parseSign(raw: unknown): SignSpec {
  const r = (raw ?? {}) as Record<string, unknown>;
  const link = r.link as Record<string, unknown> | undefined;
  const linked = link && typeof link === "object" ? { link: { label: String(link.label ?? ""), path: String(link.path ?? "") } } : {};
  return { text: String(r.text ?? ""), dynamic: r.dynamic === true, ...linked };
}

/** Whether two signs say and do the same (so an edit that changes nothing isn't one). */
export function sameSign(a: SignSpec | undefined, b: SignSpec): boolean {
  return !!a && a.text === b.text && a.dynamic === b.dynamic && a.link?.label === b.link?.label && a.link?.path === b.link?.path;
}

/**
 * A sign's fields in a map editor's inspector: a labelled text box for what
 * it says (saved when it loses focus), a switch for whether visitors can
 * write on it, and its link's text and address. For someone to talk to
 * (+words+), only what they say. Class names take the world's prefix
 * ("kt", "km").
 */
export function signFields(
  prefix: string, name: string, sign: SignSpec, focusKey: string, onChange: (sign: SignSpec) => void, options: { words?: boolean } = {},
): HTMLElement {
  const box = document.createElement("div");
  box.className = `${prefix}-editor__sign`;
  const words = options.words === true;

  const id = `${prefix}-sign-${focusKey}`;
  const label = document.createElement("label");
  label.htmlFor = id;
  label.textContent = words ? `What ${name} says` : `What the ${name.toLowerCase()} says`;
  const text = document.createElement("textarea");
  text.id = id;
  text.className = `${prefix}-editor__sign-text`;
  text.rows = 3;
  text.maxLength = SIGN_MAX_CHARS;
  text.value = sign.text;
  text.dataset.focusKey = `${focusKey}-text`;
  box.append(label, text);
  if (words) {
    text.addEventListener("change", () => onChange({ text: text.value, dynamic: false }));
    return box;
  }

  const linkLabel = field(prefix, `${id}-link-label`, `${focusKey}-link-label`, "Link text", sign.link?.label ?? "", LINK_MAX_CHARS);
  const linkPath = field(prefix, `${id}-link-path`, `${focusKey}-link-path`, "Link address (a page on this site, such as /worlds)",
    sign.link?.path ?? "", 200);
  const current = (dynamic: boolean): SignSpec => {
    const link = { label: linkLabel.input.value.trim(), path: linkPath.input.value.trim() };
    return { text: text.value, dynamic, ...(link.label || link.path ? { link } : {}) };
  };
  text.addEventListener("change", () => onChange(current(sign.dynamic)));
  linkLabel.input.addEventListener("change", () => onChange(current(sign.dynamic)));
  linkPath.input.addEventListener("change", () => onChange(current(sign.dynamic)));

  const dynamic = document.createElement("button");
  dynamic.type = "button";
  dynamic.className = `${prefix}-editor__btn ${prefix}-editor__btn--small`;
  dynamic.textContent = "Visitors can write on it";
  dynamic.setAttribute("role", "switch");
  dynamic.setAttribute("aria-checked", String(sign.dynamic));
  dynamic.setAttribute("aria-label", `Visitors can write on the ${name.toLowerCase()}`);
  dynamic.dataset.focusKey = `${focusKey}-dynamic`;
  dynamic.addEventListener("click", () => onChange(current(!sign.dynamic)));

  box.append(dynamic, linkLabel.label, linkLabel.input, linkPath.label, linkPath.input);
  return box;
}

function field(prefix: string, id: string, focusKey: string, text: string, value: string, maxLength: number) {
  const label = document.createElement("label");
  label.htmlFor = id;
  label.textContent = text;
  const input = document.createElement("input");
  input.type = "text";
  input.id = id;
  input.className = `${prefix}-editor__sign-link`;
  input.maxLength = maxLength;
  input.value = value;
  input.dataset.focusKey = focusKey;
  return { label, input };
}
