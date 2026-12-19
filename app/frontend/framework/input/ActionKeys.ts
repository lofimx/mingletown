/** What a key does besides walking. */
export type Action = "use" | "attack";

/**
 * The action keys (Steven, 2026-12-19). With W A S D on, the left hand rests
 * on the letters: F uses things and Space attacks. With the arrow layout,
 * Space uses things and X attacks. X works with letters off, a deliberate
 * exception to WCAG 2.1.4: Enter could fire on whatever widget has focus,
 * and X does nothing unless you're in a fight. Enter never acts.
 */
export function actionFor(code: string, lettersOn: boolean): Action | null {
  if (lettersOn) return code === "KeyF" ? "use" : code === "Space" ? "attack" : null;
  return code === "Space" ? "use" : code === "KeyX" ? "attack" : null;
}

/** The key to press for +action+, as the prompt shows it. */
export function keyLabel(action: Action, lettersOn: boolean): string {
  if (lettersOn) return action === "use" ? "F" : "Space";
  return action === "use" ? "Space" : "X";
}
