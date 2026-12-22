/**
 * The login form asks only for a name. Its password box opens when the name
 * is claimed: at once for a name you've given a password for in this browser
 * before (KnownNames), otherwise once the server says so (GET
 * data-name-claim-url?name=…, asked a moment after you stop typing). Enter
 * before it has answered waits for the answer, and a claimed name is stopped
 * with an error.
 *
 * Progressive enhancement: without JavaScript the server does the same after
 * the first try (SessionsController sends you back with the name filled in and
 * the box open).
 */

const PAUSE_MS = 250;
const NAME = /^[A-Za-z0-9_-]{2,20}$/;
const CLAIMED = "This name is claimed. Enter its password.";
const TAKEN = "This name has already been claimed. Enter its password to use it.";
const EMPTY = "Enter this name's password.";

export function looksLikeName(raw: string): boolean {
  return NAME.test(raw.trim());
}

function keyOf(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Claimed names you've given a password for in this browser (localStorage), case-blind. */
export class KnownNames {
  static readonly KEY = "mt-claimed-names";

  constructor(private readonly storage: Storage) {}

  has(name: string): boolean {
    return this.all().includes(keyOf(name));
  }

  add(name: string): void {
    if (!this.has(name)) this.save([...this.all(), keyOf(name)]);
  }

  remove(name: string): void {
    this.save(this.all().filter((k) => k !== keyOf(name)));
  }

  private all(): string[] {
    try {
      const names: unknown = JSON.parse(this.storage.getItem(KnownNames.KEY) ?? "[]");
      return Array.isArray(names) ? names.filter((n): n is string => typeof n === "string") : [];
    } catch {
      return [];
    }
  }

  private save(names: string[]): void {
    try {
      this.storage.setItem(KnownNames.KEY, JSON.stringify(names));
    } catch {
      // storage full or blocked: the server still asks
    }
  }
}

interface Options {
  fetch?: typeof fetch;
  storage?: Storage;
}

class Login {
  private readonly name: HTMLInputElement;
  private readonly password: HTMLInputElement;
  private readonly box: HTMLElement;
  private readonly error: HTMLElement;
  private readonly status: HTMLElement;
  private readonly known: KnownNames;
  /** What the server said, by name key (null: it couldn't say). */
  private readonly answers = new Map<string, Promise<boolean | null>>();
  private readonly said = new Map<string, boolean>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly form: HTMLFormElement,
    private readonly fetcher: typeof fetch,
    storage: Storage,
  ) {
    this.name = form.querySelector("[name=username]")!;
    this.password = form.querySelector("[name=password]")!;
    this.box = form.querySelector("[data-testid=login-password]")!;
    this.error = form.querySelector("[data-testid=login-error]")!;
    this.status = form.querySelector("[data-testid=login-status]")!;
    this.known = new KnownNames(storage);
    if (!this.box.hidden && this.name.value) this.said.set(keyOf(this.name.value), true); // the server opened it
    this.name.addEventListener("input", () => this.typed());
    form.addEventListener("submit", (e) => this.submit(e));
  }

  private typed(): void {
    this.error.textContent = "";
    const key = keyOf(this.name.value);
    this.show(this.said.get(key) ?? this.known.has(key));
    clearTimeout(this.timer);
    if (!this.said.has(key) && looksLikeName(key)) this.timer = setTimeout(() => void this.ask(key), PAUSE_MS);
  }

  private ask(key: string): Promise<boolean | null> {
    let answer = this.answers.get(key);
    if (!answer) {
      answer = this.lookup(key);
      this.answers.set(key, answer);
    }
    return answer;
  }

  private async lookup(key: string): Promise<boolean | null> {
    let claimed: boolean | null = null;
    try {
      const response = await this.fetcher(`${this.form.dataset.nameClaimUrl}?name=${encodeURIComponent(key)}`, { headers: { Accept: "application/json" } });
      if (response.ok) claimed = Boolean(((await response.json()) as { claimed?: unknown }).claimed);
    } catch {
      // offline: the server decides at login
    }
    if (claimed === null) {
      this.answers.delete(key); // ask again next time
      return null;
    }
    this.said.set(key, claimed);
    if (!claimed) this.known.remove(key);
    if (keyOf(this.name.value) === key) this.show(claimed);
    return claimed;
  }

  private show(open: boolean): void {
    if (open === !this.box.hidden) return;
    this.box.hidden = !open;
    this.status.textContent = open ? CLAIMED : "";
  }

  private submit(e: SubmitEvent): void {
    const key = keyOf(this.name.value);
    if (!this.box.hidden) {
      if (this.password.value) return this.known.add(key);
      e.preventDefault();
      this.stop(EMPTY);
      return;
    }
    if (!looksLikeName(key) || this.said.get(key) === false) return;
    e.preventDefault();
    clearTimeout(this.timer);
    void this.ask(key).then((claimed) => {
      if (keyOf(this.name.value) !== key) return; // they kept typing
      if (claimed) {
        this.show(true);
        this.stop(TAKEN);
      } else {
        this.form.submit();
      }
    });
  }

  private stop(message: string): void {
    this.error.textContent = message;
    this.password.focus();
  }
}

export const NameLogin = {
  mount(root: ParentNode, options: Options = {}): void {
    for (const form of root.querySelectorAll<HTMLFormElement>("form[data-name-claim-url]")) {
      new Login(form, options.fetch ?? window.fetch.bind(window), options.storage ?? localStorage);
    }
  },
};
