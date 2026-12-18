/** "Bob", "Bob and Carol", "Bob, Carol and Dan". */
export function listOf(names: readonly string[]): string {
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
