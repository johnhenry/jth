import { describe, it, expect } from "vitest";
import { Stack, registry } from "@johnhenry/jth-runtime";
import { next, drain, iter, exhaustIterator, take, lazyMap, lazyFilter } from "../src/iterator-ops.ts";
import { run } from "@johnhenry/jth-compiler";
import "../src/index.ts";

describe("iterator-ops: iter", () => {
  it("converts an iterable to an iterator", () => {
    const s = new Stack();
    s.push([1, 2, 3]);
    iter(s);
    const it = s.peek() as Iterator<number>;
    expect(typeof it.next).toBe("function");
    expect(it.next()).toEqual({ done: false, value: 1 });
  });

  it("works with strings", () => {
    const s = new Stack();
    s.push("ab");
    iter(s);
    const it = s.peek() as Iterator<string>;
    expect(it.next()).toEqual({ done: false, value: "a" });
  });

  it("passes non-iterables through unchanged", () => {
    const s = new Stack();
    s.push(42);
    iter(s);
    expect(s.toArray()).toEqual([42]);
  });
});

describe("iterator-ops: next", () => {
  it("pulls the next value, keeping the iterator below it", () => {
    const s = new Stack();
    s.push([10, 20][Symbol.iterator]());
    next(s);
    const arr = s.toArray();
    expect(arr).toHaveLength(2);
    expect(typeof (arr[0] as Iterator<number>).next).toBe("function");
    expect(arr[1]).toBe(10);
  });

  it("on exhaustion pushes only the iterator back", () => {
    const s = new Stack();
    const it = [][Symbol.iterator]();
    s.push(it);
    next(s);
    expect(s.toArray()).toEqual([it]);
  });

  it("passes non-iterators through unchanged", () => {
    const s = new Stack();
    s.push("plain");
    next(s);
    expect(s.toArray()).toEqual(["plain"]);
  });

  it("successive next calls walk the iterator", () => {
    const s = new Stack();
    s.push([1, 2][Symbol.iterator]());
    next(s);
    const value1 = s.pop();
    next(s);
    const value2 = s.pop();
    expect([value1, value2]).toEqual([1, 2]);
  });
});

describe("iterator-ops: drain", () => {
  it("drains n values, iterator stays on top", () => {
    const s = new Stack();
    s.push([1, 2, 3, 4][Symbol.iterator]());
    drain(3)(s);
    const arr = s.toArray();
    expect(arr.slice(0, 3)).toEqual([1, 2, 3]);
    expect(typeof (arr[3] as Iterator<number>).next).toBe("function");
  });

  it("stops early when the iterator is exhausted", () => {
    const s = new Stack();
    s.push([1][Symbol.iterator]());
    drain(5)(s);
    const arr = s.toArray();
    expect(arr).toHaveLength(2);
    expect(arr[0]).toBe(1);
  });

  it("defaults to draining one value", () => {
    const s = new Stack();
    s.push([7, 8][Symbol.iterator]());
    drain()(s);
    const arr = s.toArray();
    expect(arr[0]).toBe(7);
    expect(arr).toHaveLength(2);
  });

  it("passes non-iterators through unchanged", () => {
    const s = new Stack();
    s.push(99);
    drain(2)(s);
    expect(s.toArray()).toEqual([99]);
  });
});

describe("iterator-ops: exhaustIterator (..)", () => {
  it("collects all remaining values into an array", () => {
    const s = new Stack();
    s.push([1, 2, 3][Symbol.iterator]());
    exhaustIterator(s);
    expect(s.toArray()).toEqual([[1, 2, 3]]);
  });

  it("spreads any iterable (e.g. a string)", () => {
    const s = new Stack();
    s.push("abc");
    exhaustIterator(s);
    expect(s.toArray()).toEqual([["a", "b", "c"]]);
  });

  it("passes non-iterables through unchanged", () => {
    const s = new Stack();
    s.push(5);
    exhaustIterator(s);
    expect(s.toArray()).toEqual([5]);
  });
});

describe("iterator-ops: registered ops via jth programs", () => {
  it("iter + next pull values from an array", async () => {
    const { stack } = await run("[10 20 30] iter next;");
    const arr = stack.toArray();
    expect(arr[arr.length - 1]).toBe(10);
  });

  it('".." is registered (the lexer does not currently tokenize it, so via registry)', () => {
    // Note: `..` in jth source lexes as two `.` operators, so the ".."
    // registration is only reachable programmatically today.
    const fn = registry.get("..");
    expect(fn).toBe(exhaustIterator);
    const s = new Stack();
    s.push([4, 5][Symbol.iterator]());
    fn!(s);
    expect(s.toArray()).toEqual([[4, 5]]);
  });
});

// `next` and `drain` take the iterator and hand it straight back on the stack
// (the program may `dup` it or keep pulling), so they never own it and must
// not close it. Spread (`..`) does own it and relies on the iterator protocol.
describe("iterator-ops: iterator lifecycle (return())", () => {
  function counted(values: number[], failAt?: number) {
    const log = { returns: 0, pulled: 0 };
    function* gen() {
      try {
        for (const v of values) {
          log.pulled++;
          if (log.pulled === failAt) throw new Error("boom");
          yield v;
        }
      } finally {
        log.returns++; // runs on return() of a suspended generator, and on completion/throw
      }
    }
    return { it: gen(), log };
  }

  it("next leaves a partially consumed iterator open and usable", () => {
    const { it, log } = counted([1, 2, 3]);
    const s = new Stack();
    s.push(it);
    next(s);
    expect(log.returns).toBe(0);
    expect(s.toArray()[0]).toBe(it);
    expect(it.next()).toEqual({ done: false, value: 2 });
  });

  it("drain(n) leaves the iterator open and usable", () => {
    const { it, log } = counted([1, 2, 3, 4]);
    const s = new Stack();
    s.push(it);
    drain(2)(s);
    expect(log.returns).toBe(0);
    expect(it.next()).toEqual({ done: false, value: 3 });
  });

  it("drain past the end finishes the generator exactly once", () => {
    const { it, log } = counted([1]);
    const s = new Stack();
    s.push(it);
    drain(5)(s);
    expect(log.returns).toBe(1);
    expect(s.toArray()).toEqual([1, it]);
  });

  it("an iterator that throws mid-drain propagates the error and is not return()ed again", () => {
    const { it, log } = counted([1, 2, 3], 2);
    const s = new Stack();
    s.push(it);
    expect(() => drain(3)(s)).toThrow("boom");
    expect(log.returns).toBe(1); // the generator's own unwinding only
    expect(it.return!(undefined)).toEqual({ done: true, value: undefined });
    expect(log.returns).toBe(1);
  });

  it("`..` exhausts a partially consumed iterator and closes it once", () => {
    const { it, log } = counted([1, 2, 3]);
    const s = new Stack();
    s.push(it);
    next(s);
    s.pop();
    exhaustIterator(s);
    expect(s.toArray()).toEqual([[2, 3]]);
    expect(log.returns).toBe(1);
  });
});

describe(".. from source", () => {
  it("exhausts an iterator into an array", async () => {
    const { stack } = await run("[1 2 3] iter ..;");
    expect(stack.toArray()).toEqual([[1, 2, 3]]);
  });
});

describe("lazy sequences: take, lazy-map, lazy-filter (issue #73)", () => {
  /** Endless 1, 2, 3, ... that records pulls and whether it was closed. */
  function naturals() {
    const log = { pulled: 0, closed: 0 };
    const it: Iterator<number> = {
      next: () => ({ done: false, value: ++log.pulled }),
      return: () => (log.closed++, { done: true, value: undefined }),
    };
    return { it, log };
  }
  /** Run a jth program with `src` available as an operator pushing `value`. */
  async function withSource(value: unknown, program: string) {
    const scoped = {
      set: () => {},
      resolve: (n: string) => (n === "src" ? (s: Stack) => s.push(value) : registry.resolve(n)),
    };
    return (await run(program, { registry: scoped })).stack.toArray();
  }

  it("take(n) pulls exactly n values from an endless iterator and closes it", async () => {
    const { it: source, log } = naturals();
    expect(await withSource(source, "src take(3) ..;")).toEqual([[1, 2, 3]]);
    expect(log).toEqual({ pulled: 3, closed: 1 });
  });

  it("take(n) pulls nothing until its result is pulled", async () => {
    const { it: source, log } = naturals();
    const out = await withSource(source, "src take(3) next;");
    expect(out[1]).toBe(1);
    expect(log).toEqual({ pulled: 1, closed: 0 });
  });

  it("take(0) pulls nothing and closes the source", async () => {
    const { it: source, log } = naturals();
    expect(await withSource(source, "src take(0) ..;")).toEqual([[]]);
    expect(log).toEqual({ pulled: 0, closed: 1 });
  });

  it("take(n) past the end yields what there is, and accepts an array", async () => {
    expect(await withSource(null, "[1 2] iter take(9) ..;")).toEqual([[1, 2]]);
    expect(await withSource(null, "[1 2 3] take(2) ..;")).toEqual([[1, 2]]);
  });

  it("take rejects a count that is not a whole number >= 0", () => {
    for (const n of [-1, 1.5, NaN, "2", undefined]) {
      expect(() => take(n as number), String(n)).toThrow(expect.objectContaining({ code: "TYPE_ERROR" }));
    }
  });

  it("lazy-map and lazy-filter only touch the values that are asked for", async () => {
    const { it: source, log } = naturals();
    expect(
      await withSource(source, "src #[ 2 % 0 = ] lazy-filter #[ 10 * ] lazy-map take(2) ..;")
    ).toEqual([[20, 40]]);
    expect(log).toEqual({ pulled: 4, closed: 1 });
  });

  it("closing the result before the first pull still closes the source", async () => {
    for (const op of ["#[ 1 + ] lazy-map", "#[ 1 + ] lazy-filter"]) {
      const { it: source, log } = naturals();
      expect(await withSource(source, `src ${op} take(0) ..;`)).toEqual([[]]);
      expect(log, op).toEqual({ pulled: 0, closed: 1 });
    }
  });

  it("a block that throws closes the source", async () => {
    const { it: source, log } = naturals();
    await expect(withSource(source, 'src #[ drop "boom" throw ] lazy-map ..;')).rejects.toThrow("boom");
    expect(log).toEqual({ pulled: 1, closed: 1 });
  });

  it("each value runs on its own stack, like map", async () => {
    expect(await withSource(null, "7 [1 2] #[ dup ] lazy-map ..;")).toEqual([7, [1, 2]]);
  });

  it("an async block is an error, never a truthy result", async () => {
    const asyncFalse = async (s: Stack) => {
      s.pop();
      s.push(false);
    };
    const promiseValue = (s: Stack) => {
      s.pop();
      s.push(Promise.reject(new Error("must not surface as unhandled")));
    };
    for (const lazyOp of [lazyMap, lazyFilter]) {
      for (const block of [asyncFalse, promiseValue]) {
        const { it: source, log } = naturals();
        const s = new Stack();
        s.push(source, block);
        lazyOp(s);
        const out = s.pop() as Iterator<unknown>;
        expect(() => out.next()).toThrow(expect.objectContaining({ code: "ASYNC_BLOCK" }));
        expect(log).toEqual({ pulled: 1, closed: 1 });
      }
    }
  });

  it("rejects a missing block, a non-iterable and an async iterator", async () => {
    async function* later() {
      yield 1;
    }
    await expect(withSource(null, "[1] 2 lazy-map;")).rejects.toMatchObject({ code: "TYPE_ERROR" });
    for (const op of ["take(1)", "#[ ] lazy-map", "#[ ] lazy-filter"]) {
      await expect(withSource(5, `src ${op};`), op).rejects.toMatchObject({ code: "TYPE_ERROR" });
      await expect(withSource(null, `src ${op};`), op).rejects.toMatchObject({ code: "TYPE_ERROR" });
      await expect(withSource(later(), `src ${op};`), op).rejects.toThrow(/async iterators/);
    }
  });

  it("stops at the run's time limit when a filter never matches", async () => {
    const { it: source } = naturals();
    const scoped = {
      set: () => {},
      resolve: (n: string) => (n === "src" ? (s: Stack) => s.push(source) : registry.resolve(n)),
    };
    await expect(
      run("src #[ drop false ] lazy-filter ..;", { registry: scoped, timeoutMs: 100 })
    ).rejects.toThrow(/timed out/);
  });
});
