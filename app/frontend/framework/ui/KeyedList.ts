/**
 * Keeps a container's children in sync with a list of items, by key: creates
 * elements for new keys, updates existing ones in place, removes stale ones and
 * fixes order. Elements are never rebuilt just because data changed, so focus,
 * scroll position and DOM references (assistive tech, tests) survive updates.
 */
export function syncKeyed<T>(
  container: HTMLElement,
  items: readonly T[],
  keyOf: (item: T) => string,
  create: (item: T) => HTMLElement,
  update: (el: HTMLElement, item: T) => void = () => {},
): void {
  const existing = new Map<string, HTMLElement>();
  for (const child of [...container.children] as HTMLElement[]) {
    if (child.dataset.key !== undefined) existing.set(child.dataset.key, child);
  }
  const wanted = new Set<string>();
  items.forEach((item, index) => {
    const key = keyOf(item);
    wanted.add(key);
    let el = existing.get(key);
    if (!el) {
      el = create(item);
      el.dataset.key = key;
    }
    update(el, item);
    const at = container.children[index];
    if (at !== el) container.insertBefore(el, at ?? null);
  });
  for (const [key, el] of existing) if (!wanted.has(key)) el.remove();
}
