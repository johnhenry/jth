/// <reference lib="esnext.iterator" />
import { op } from "@johnhenry/jth-runtime";
import type { Stack } from "@johnhenry/jth-runtime";
import { JthRuntimeError } from "@johnhenry/jth-types";
import { transduceSync } from "@johnhenry/iteration/transduce";
import { filter, map } from "@johnhenry/iteration/transducers";
import type { Transducer } from "@johnhenry/iteration/iterator-tools";
import { assertBlock, isThenable, runBlock } from "./block-runner.ts";
import { typeName } from "./stack-ops.ts";

export const next = op(1)((obj) => {
  if (!obj?.next) return [obj];
  const { done, value } = obj.next();
  return done ? [obj] : [obj, value];
});

export const drain =
  (n = 1) =>
  op(1)((obj) => {
    const results = [obj];
    if (obj && typeof obj.next === "function") {
      for (let i = 0; i < n; i++) {
        const { done, value } = obj.next();
        if (done) break;
        results.splice(results.length - 1, 0, value); // insert before iterator
      }
    }
    return results;
  });

export const iter = op(1)((a) => {
  if (a && typeof a[Symbol.iterator] === "function")
    return [a[Symbol.iterator]()];
  return [a];
});

export const exhaustIterator = op(1)((a) => {
  if (a && a[Symbol.iterator]) return [[...a]];
  return [a];
});

// ── Lazy sequences ───────────────────────────────────────────────────
// take, lazy-map and lazy-filter return a new iterator and pull from their
// source only when that iterator is pulled. The new iterator owns the source:
// finishing it, closing it, or a block that throws closes the source too
// (unlike `next` and `drain`, which hand the same iterator back).

function typeError(message: string): JthRuntimeError {
  return new JthRuntimeError(message, undefined, undefined, "TYPE_ERROR");
}

/** An iterator over `source`, which may be an iterator or an iterable. */
function iteratorOver(source: any, opName: string): IteratorObject<unknown> {
  const iterable = source != null && typeof source[Symbol.iterator] === "function";
  if (!iterable && typeof source?.[Symbol.asyncIterator] === "function") {
    throw typeError(`${opName}: async iterators are not supported`);
  }
  if (!iterable && typeof source?.next !== "function") {
    throw typeError(`${opName}: expected an iterator or iterable (got ${typeName(source)})`);
  }
  return Iterator.from(source as Iterable<unknown>);
}

// take: configured -- take(n) limits an iterator to its first n values
export const take = (n: number) => {
  if (typeof n !== "number" || n < 0 || !(Number.isInteger(n) || n === Infinity)) {
    throw typeError(`take: expected a whole number >= 0 (got ${String(n)})`);
  }
  return op(1)((source) => [iteratorOver(source, "take").take(n)]);
};

/**
 * Run a block on one item and return its result, for operators whose output is
 * a plain (sync) iterator. They cannot wait for a block, and a Promise used as
 * a predicate result would count as truthy, so an async block is an error.
 */
function runSyncBlock(stack: Stack, block: unknown, item: unknown, opName: string): unknown {
  const done = runBlock(stack, block, item);
  const result = isThenable(done) ? done : done.pop();
  if (isThenable(result)) {
    // The result is discarded: do not let its failure surface as unhandled.
    result.then(undefined, () => {});
    throw new JthRuntimeError(
      `${opName}: the block is async, but lazy operators only take synchronous blocks`,
      undefined,
      undefined,
      "ASYNC_BLOCK"
    );
  }
  return result;
}

const lazy =
  (opName: string, transducer: (fn: (item: unknown) => any) => Transducer<unknown, unknown>) =>
  (stack: Stack): void => {
    const block = stack.pop();
    const input = stack.pop();
    assertBlock(block, opName);
    const source = iteratorOver(input, opName);
    const output = transduceSync(
      transducer((item) => runSyncBlock(stack, block, item, opName))
    )(source);
    let started = false;
    stack.push(
      Iterator.from<unknown>({
        next() {
          started = true;
          return output.next();
        },
        return() {
          // Closing a generator that never ran does not reach its source.
          if (!started) source.return?.();
          return output.return(undefined);
        },
      })
    );
  };

// lazy-map: iterator #[ block ] lazy-map -- map, one item per pull
export const lazyMap = lazy("lazy-map", map);

// lazy-filter: iterator #[ block ] lazy-filter -- filter, pulling until an item passes
export const lazyFilter = lazy("lazy-filter", filter);
