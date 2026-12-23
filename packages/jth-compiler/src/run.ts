/**
 * The single shared "run a jth program" pipeline:
 * transform (lex → parse → generate) + new Function + execute.
 *
 * Every in-process consumer (jth-repl's evaluator, jth-eval's evalJth and
 * JthContext, the e2e test helper) executes through run(); this file owns
 * the ONLY `new Function` execution site for jth programs.
 *
 * Note: run() does not register the standard library. Callers that want
 * stdlib words must `import "@johnhenry/jth-stdlib"` themselves (all current callers
 * do), or pass a pre-populated registry.
 */

import { Stack, processN, captureOutput, registry as globalRegistry } from "@johnhenry/jth-runtime";
import { transform } from "./transform.ts";

/** Minimal registry surface the generated code needs (`registry.resolve`). */
export interface RegistryLike {
  resolve(name: string): unknown;
  set(name: string, fn: unknown): void;
}

export interface RunOptions {
  /**
   * Registry the program resolves operators against (e.g. jth-eval's
   * sandbox ScopedRegistry). Defaults to the global jth-runtime registry.
   */
  registry?: RegistryLike;
  /**
   * Stack to execute against. Defaults to a fresh Stack; persistent
   * consumers (REPL, JthContext) pass their own.
   */
  stack?: Stack;
  /**
   * Max execution time in ms. 0 (default) disables the timeout. Synchronous
   * code is checked between items and loop iterations; one long-running
   * operator or inline JS call is not interrupted, but the run still rejects
   * when it returns.
   */
  timeoutMs?: number;
  /**
   * Capture output written by printing operators (`peek`, `peek-all`) during
   * execution into RunResult.output. Scoped to this run; the global
   * console.log is never replaced (so inline-JS `console.log` calls are not
   * captured).
   */
  captureLog?: boolean;
  /**
   * Reject inline JS (`((...))`) at compile time with OP_NOT_ALLOWED.
   * Sandboxed consumers (jth-eval) set this: inline JS trivially escapes
   * any operator allowlist.
   */
  forbidInlineJS?: boolean;
}

export interface RunResult {
  /** The stack the program ran against (same instance as opts.stack). */
  stack: Stack;
  /** Top of the stack after execution (undefined if empty). */
  value: unknown;
  /** Captured console output ("" unless captureLog was set). */
  output: string;
}

/**
 * Compile and execute jth source. The generated code drives processN,
 * which keeps its sync-fast-path / async-promotion semantics; run()
 * simply awaits the wrapping async IIFE.
 */
export async function run(source: string, opts: RunOptions = {}): Promise<RunResult> {
  const {
    registry = globalRegistry,
    stack = new Stack(),
    timeoutMs = 0,
    captureLog = false,
    forbidInlineJS = false,
  } = opts;

  const js = transform(source, { preamble: false, forbidInlineJS });

  // The generated code references `stack`, `processN`, and `registry`.
  // Wrap in an async IIFE so top-level `await processN(...)` works.
  const fn = new Function(
    "stack",
    "processN",
    "registry",
    `return (async () => {\n${js}\n})();`
  ) as (stack: Stack, processN: unknown, registry: RegistryLike) => Promise<void>;

  const outputLines: string[] = [];

  // Output is captured per evaluation, never by replacing the global
  // console.log, so concurrent run() calls and unrelated host logging cannot
  // interfere with each other. The sink is attached explicitly to the run's
  // stack (inherited by child stacks) so it survives `await` even where
  // AsyncLocalStorage is shimmed (browsers, Workers); AsyncLocalStorage inside
  // jth-runtime remains as a fallback for operators that use a fresh Stack.
  const sink = (line: string) => void outputLines.push(line);
  const prevSink = stack._sink;
  if (captureLog) stack._sink = sink;
  const prevDeadline = stack._deadline;
  const deadline =
    timeoutMs > 0 ? { at: Date.now() + timeoutMs, ms: timeoutMs } : undefined;
  stack._deadline = deadline;
  const restoreDeadline = () => {
    if (stack._deadline === deadline) stack._deadline = prevDeadline;
  };
  let execution: Promise<void>;
  try {
    execution = captureLog
      ? captureOutput(sink, () => fn(stack, processN, registry))
      : fn(stack, processN, registry);
  } catch (e) {
    if (captureLog) stack._sink = prevSink;
    restoreDeadline();
    throw e;
  }
  // Restored on settlement, not on timeout: an abandoned async run keeps its
  // (expired) deadline and stops at its next step.
  execution.then(restoreDeadline, restoreDeadline);
  if (captureLog) {
    const restore = () => { stack._sink = prevSink; };
    execution.then(restore, restore);
  }

  if (timeoutMs > 0) {
    await Promise.race([
      execution,
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error(`Evaluation timed out after ${timeoutMs}ms`)),
          timeoutMs
        )
      ),
    ]);
  } else {
    await execution;
  }
  // A synchronous program settles before the timer above can fire, and `try`
  // can swallow the error thrown inside a loop: check the clock as well.
  if (deadline && Date.now() > deadline.at) {
    throw new Error(`Evaluation timed out after ${timeoutMs}ms`);
  }

  const arr = stack.toArray();
  return {
    stack,
    value: arr.length > 0 ? arr[arr.length - 1] : undefined,
    output: outputLines.join("\n"),
  };
}
