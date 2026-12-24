import { describe, it, expect } from "vitest";
import { run } from "../src/run.ts";
import "@johnhenry/jth-stdlib";

/**
 * Configured-operator syntax `name(args)` must reach real, registered ops.
 * These go through source text (lex -> parse -> codegen -> run), not the
 * exported stdlib factories (audit #28 item 5).
 */
async function stackOf(src: string): Promise<unknown[]> {
  return (await run(src)).stack.toArray();
}

describe("configured stack ops resolve from jth source", () => {
  it("keepN(2) keeps only the bottom 2 items", async () => {
    expect(await stackOf("1 2 3 keepN(2);")).toEqual([1, 2]);
  });

  it("retrieve(0) keeps only the top item; retrieve(1) the second from top", async () => {
    expect(await stackOf("1 2 3 retrieve(0);")).toEqual([3]);
    expect(await stackOf("1 2 3 retrieve(1);")).toEqual([2]);
  });

  it("dig(1) pulls an item to the top", async () => {
    expect(await stackOf("1 2 3 dig(1);")).toEqual([1, 3, 2]);
  });

  it("bury(1) moves the top item down", async () => {
    expect(await stackOf("1 2 3 bury(1);")).toEqual([1, 3, 2]);
  });

  it("the config argument is consumed (not left on the stack)", async () => {
    expect(await stackOf("5 6 keepN(1);")).toEqual([5]);
  });

  it("works inside blocks and with peek-all", async () => {
    const r = await run("1 2 3 keepN(2) peek-all;", { captureLog: true });
    expect(r.output).toBe("1 2");
  });

  it("cycle(n) moves the top item to the bottom n times", async () => {
    expect(await stackOf("1 2 3 cycle(1);")).toEqual([3, 1, 2]);
    expect(await stackOf("1 2 3 cycle(2);")).toEqual([2, 3, 1]);
    expect(await stackOf("1 2 3 cycle(0);")).toEqual([1, 2, 3]);
  });

  it("recycle(n) moves the bottom item to the top n times", async () => {
    expect(await stackOf("1 2 3 recycle(1);")).toEqual([2, 3, 1]);
    expect(await stackOf("1 2 3 cycle(2) recycle(2);")).toEqual([1, 2, 3]);
  });

  it("cycle/recycle leave an empty stack empty and reduce huge counts", async () => {
    expect(await stackOf("cycle(1);")).toEqual([]);
    expect(await stackOf("recycle(1);")).toEqual([]);
    // 1e15 % 3 === 1; looping 1e15 times would never finish.
    expect(await stackOf("1 2 3 cycle(1000000000000000);")).toEqual([3, 1, 2]);
    expect(await stackOf("1 2 3 recycle(1000000000000000);")).toEqual([2, 3, 1]);
  });

  it("drain(n) pulls up to n values and keeps the iterator on top", async () => {
    const two = await stackOf("[1 2 3] iter drain(2);");
    expect(two.slice(0, -1)).toEqual([1, 2]);
    expect(typeof (two.at(-1) as Iterator<unknown>).next).toBe("function");
    expect(await stackOf("[1 2 3] iter drain(2) drop;")).toEqual([1, 2]);
    expect(await stackOf("[1 2] iter drain(9) drop;")).toEqual([1, 2]);
    expect(await stackOf("[1 2 3] iter drain(1) ..;")).toEqual([1, [2, 3]]);
  });

  it("get(key) reads an object property or array index", async () => {
    expect(await stackOf('{ "a" 1 } get("a");')).toEqual([1]);
    expect(await stackOf('{ "a" 1 } get("b");')).toEqual([undefined]);
    expect(await stackOf("[7 8] get(1);")).toEqual([8]);
    await expect(run('null get("a");')).rejects.toMatchObject({ code: "TYPE_ERROR" });
  });

  it("hasKey(key) and its alias has-key(key) test for a property", async () => {
    for (const name of ["hasKey", "has-key"]) {
      expect(await stackOf(`{ "a" null } ${name}("a");`)).toEqual([true]);
      expect(await stackOf(`{ "a" null } ${name}("b");`)).toEqual([false]);
    }
  });

  it("split(sep) and join(sep) convert between strings and arrays", async () => {
    expect(await stackOf('"a,b,c" split(",");')).toEqual([["a", "b", "c"]]);
    expect(await stackOf('["a" "b"] join("-");')).toEqual(["a-b"]);
    expect(await stackOf('"a b" split(" ") #[ upper ] map join("");')).toEqual(["AB"]);
  });

  it("a program can still define its own operator under one of the new names", async () => {
    const reg = new Map<string, unknown>();
    const { registry } = await import("@johnhenry/jth-runtime");
    const scoped = {
      set: (n: string, f: unknown) => void reg.set(n, f),
      resolve: (n: string) => reg.get(n) ?? registry.resolve(n),
    };
    const { stack } = await run("#[ 99 ] :variance; variance;", { registry: scoped as never });
    expect(stack.toArray()).toEqual([99]);
  });

  it("still reports unknown configured operators", async () => {
    await expect(run("1 notAnOp(2);")).rejects.toMatchObject({ code: "UNKNOWN_OPERATOR" });
  });
});

describe("plain ops wired by issue #61 resolve from jth source", () => {
  it("keepHalf keeps an odd middle item, dropHalf drops it", async () => {
    expect(await stackOf("1 2 3 keepHalf;")).toEqual([1, 2]);
    expect(await stackOf("1 2 3 dropHalf;")).toEqual([1]);
    expect(await stackOf("1 2 3 4 keepHalf;")).toEqual([1, 2]);
    expect(await stackOf("1 2 3 4 dropHalf;")).toEqual([1, 2]);
  });

  it("variance / stddev divide by n; the sample- forms by n - 1", async () => {
    expect(await stackOf("2 4 4 4 5 5 7 9 variance;")).toEqual([4]);
    expect(await stackOf("2 4 4 4 5 5 7 9 stddev;")).toEqual([2]);
    expect(await stackOf("1 3 5 sample-variance;")).toEqual([4]);
    expect(await stackOf("1 3 5 sample-stddev;")).toEqual([2]);
  });
});
