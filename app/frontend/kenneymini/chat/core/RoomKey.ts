/** Mirrors Kenneymini::ChatRoom keys. */
export function dmKey(a: string, b: string): string {
  return `dm:${[a.toLowerCase(), b.toLowerCase()].sort().join("|")}`;
}

export function kindOf(key: string): string {
  return key.split(":", 1)[0];
}
