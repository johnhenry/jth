import { StackUnderflowError } from "@johnhenry/jth-types";

export class Stack {
  #data: unknown[] = [];
  _condStack?: unknown[];
  /**
   * Output sink for the run this stack belongs to (set by `run({captureLog})`).
   * Explicit, per-run scoping that works where AsyncLocalStorage cannot be
   * relied on (browser/Worker shims lose the store at the first `await`).
   */
  _sink?: (line: string) => void;
  /**
   * Time limit of the run this stack belongs to (set by `run({timeoutMs})`),
   * inherited by `child()` like the output sink.
   */
  _deadline?: { at: number; ms: number };

  /**
   * Throw if the run's time limit has passed. A synchronous program blocks the
   * event loop, so no timer can interrupt it: `processN` and the loop operators
   * call this instead.
   */
  checkDeadline(): void {
    if (this._deadline !== undefined && Date.now() > this._deadline.at) {
      throw new Error(`Evaluation timed out after ${this._deadline.ms}ms`);
    }
  }

  push(...vals: unknown[]) {
    this.#data.push(...vals);
  }

  /**
   * Pop and return the top item. Throws StackUnderflowError (code STACK_UNDERFLOW)
   * if the stack is empty, rather than silently returning `undefined` and
   * letting that corruption (NaN, false-positive comparisons, etc.)
   * propagate through downstream operators.
   */
  pop(): unknown {
    if (this.#data.length === 0) {
      throw new StackUnderflowError({ expected: 1, actual: 0 });
    }
    return this.#data.pop();
  }

  /**
   * Pop and return the top `n` items (bottom-to-top order). Throws
   * JthRuntimeError (STACK_UNDERFLOW) if fewer than `n` items are
   * available — a partial/short result would otherwise silently corrupt
   * whatever operator requested exactly `n` operands.
   *
   * Use `n = 0` (fixed-arity variadic-like calls) or the dedicated
   * `variadic()` helper in op.ts for "consume however many there are,
   * including zero" semantics — that is a deliberately different contract
   * from this "I need exactly n" one.
   */
  popN(n: number): unknown[] {
    if (this.#data.length < n) {
      throw new StackUnderflowError({ expected: n, actual: this.#data.length });
    }
    const result: unknown[] = [];
    for (let i = 0; i < n; i++) {
      result.unshift(this.#data.pop());
    }
    return result;
  }

  peek(): unknown {
    return this.#data[this.#data.length - 1];
  }

  peekN(n: number): unknown[] {
    return this.#data.slice(-n);
  }

  get length(): number {
    return this.#data.length;
  }

  toArray(): unknown[] {
    return [...this.#data];
  }

  clear() {
    this.#data.length = 0;
  }

  isEmpty(): boolean {
    return this.#data.length === 0;
  }

  swap() {
    const len = this.#data.length;
    if (len < 2) {
      throw new StackUnderflowError({ expected: 2, actual: len });
    }
    const tmp = this.#data[len - 1];
    this.#data[len - 1] = this.#data[len - 2];
    this.#data[len - 2] = tmp;
  }

  dup() {
    if (this.#data.length === 0) {
      throw new StackUnderflowError({ expected: 1, actual: 0 });
    }
    this.#data.push(this.#data[this.#data.length - 1]);
  }

  /** A fresh, empty stack that inherits this stack's output sink and deadline. */
  child(): Stack {
    const s = new Stack();
    s._sink = this._sink;
    s._deadline = this._deadline;
    return s;
  }

  clone(): Stack {
    const s = this.child();
    s.push(...this.#data);
    return s;
  }

  [Symbol.iterator]() {
    return this.#data[Symbol.iterator]();
  }
}
