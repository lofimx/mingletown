/**
 * Undo/redo over immutable snapshots, plus "unsaved changes" tracking.
 * Immutable: every operation returns a new History.
 */
export class History<T> {
  private constructor(
    private readonly past: readonly T[],
    readonly current: T,
    private readonly future: readonly T[],
    private readonly saved: T,
    private readonly limit: number,
  ) {}

  static start<T>(initial: T, limit = 200): History<T> {
    return new History([], initial, [], initial, limit);
  }

  /** Records a new state (ignored if it's the current one); clears redo. */
  push(next: T): History<T> {
    if (next === this.current) return this;
    const past = [...this.past, this.current].slice(-this.limit);
    return new History(past, next, [], this.saved, this.limit);
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  undo(): History<T> {
    if (!this.canUndo) return this;
    return new History(this.past.slice(0, -1), this.past[this.past.length - 1], [this.current, ...this.future], this.saved, this.limit);
  }

  redo(): History<T> {
    if (!this.canRedo) return this;
    return new History([...this.past, this.current], this.future[0], this.future.slice(1), this.saved, this.limit);
  }

  /** True when the current state isn't the one last saved. */
  get dirty(): boolean {
    return this.current !== this.saved;
  }

  markSaved(state: T = this.current): History<T> {
    return new History(this.past, this.current, this.future, state, this.limit);
  }
}
