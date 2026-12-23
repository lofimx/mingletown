import type { ModelRef } from "./EditableMap";

export interface CatalogueEntry extends ModelRef {
  readonly label: string;
  readonly kind: "floor" | "object";
  readonly blocks: boolean;
  /** What the action button does with it ("chest", "sign"), from Kenneymini::Usables. */
  readonly use?: string;
}

export const PACK_LABELS: Readonly<Record<string, string>> = {
  skate: "Skate park", shop: "Shop", arcade: "Arcade", dungeon: "Dungeon", forest: "Forest", arena: "Arena", characters: "Accessories",
};

/** The editor's palette over the server's catalogue: filter by kind, pack and search text. */
export class Palette {
  private readonly byKey: ReadonlyMap<string, CatalogueEntry>;

  constructor(readonly entries: readonly CatalogueEntry[]) {
    this.byKey = new Map(entries.map((e) => [key(e), e]));
  }

  entry(ref: ModelRef): CatalogueEntry | undefined {
    return this.byKey.get(key(ref));
  }

  /** A sign (Kenney Mini's banners): the editor sets what it says. */
  isSign(ref: ModelRef): boolean {
    return this.entry(ref)?.use === "sign";
  }

  /** Someone to talk to who isn't a person (Security): the editor sets what they say. */
  talks(ref: ModelRef): boolean {
    return this.entry(ref)?.use === "npc";
  }

  /** "Wall (Shop)": unique enough to announce and list. */
  labelOf(ref: ModelRef): string {
    const e = this.entry(ref);
    return e ? `${e.label} (${PACK_LABELS[e.pack] ?? e.pack})` : `${ref.model} (${ref.pack})`;
  }

  packs(kind: "floor" | "object"): string[] {
    return [...new Set(this.entries.filter((e) => e.kind === kind).map((e) => e.pack))];
  }

  filter(kind: "floor" | "object", pack: string | null, query = ""): CatalogueEntry[] {
    const q = query.trim().toLowerCase();
    return this.entries.filter((e) =>
      e.kind === kind && (pack === null || e.pack === pack) && (!q || e.label.toLowerCase().includes(q) || e.model.includes(q)),
    );
  }
}

export function key(ref: ModelRef): string {
  return `${ref.pack}/${ref.model}`;
}
