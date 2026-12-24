// Helpers for operators that run a block per element. Internal: not exported
// from the package.
import { processN } from "@johnhenry/jth-runtime";
import type { Stack } from "@johnhenry/jth-runtime";
import { JthRuntimeError } from "@johnhenry/jth-types";
import { typeName } from "./stack-ops.ts";

/**
 * Type-check helper shared by map/filter/reduce: these previously threw raw,
 * unhelpful TypeErrors (e.g. `arr.length` on a non-array) on malformed
 * input instead of the codebase's own JthRuntimeError convention (see
 * `apply` in stack-ops.ts). Stack underflow itself is now handled by
 * Stack.pop() (throws STACK_UNDERFLOW) -- this only guards popped *types*.
 */
export function assertBlock(value: unknown, opName: string): asserts value is (...args: any[]) => any {
  if (typeof value !== "function") {
    throw new JthRuntimeError(
      `${opName}: expected a block/function on top of the stack (got ${typeName(value)})`,
      undefined,
      undefined,
      "TYPE_ERROR"
    );
  }
}

// ── Block runner ─────────────────────────────────────────────────────
// Each element gets its own isolated Stack; the block runs against it via
// processN, so thenable results are detected/awaited with exactly the same
// sync-fast-path / async-promotion semantics as the rest of the language.
// Returns the isolated stack, or a Promise of it if the block was async.
export const runBlock = (parent: Stack, block: unknown, ...seed: unknown[]): Stack | Promise<Stack> => {
  const s = parent.child();
  s.push(...seed);
  if (typeof block !== "function") return s;
  return processN(s, [block]) as Stack | Promise<Stack>;
};

export const isThenable = (v: unknown): v is Promise<Stack> =>
  !!v && typeof (v as Promise<unknown>).then === "function";
