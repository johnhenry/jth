import { describe, it, expect } from "vitest";
import { evalJth } from "../src/eval.ts";
import { JthContext } from "../src/context.ts";

const TIMED_OUT = /Evaluation timed out after 50ms/;

describe("timeout applies to synchronous programs", () => {
  // Each of these would run for far longer than the limit (some forever).
  it.each([
    ["times with a body", "0 #[ ++ ] 1000000000 times;"],
    ["times with an empty body", "#[ ] 1000000000000 times;"],
    ["a loop inside try", "#[ #[ true ] #[ ] while ] try;"],
    ["a loop inside map", "[1] #[ #[ ] 1000000000000 times ] map;"],
  ])("stops %s", async (_label, code) => {
    await expect(evalJth(code, { timeout: 50 })).rejects.toThrow(TIMED_OUT);
  }, 20_000);

  it("rejects a program that finishes after the limit", async () => {
    const spin = () => {
      const end = Date.now() + 100;
      while (Date.now() < end);
    };
    await expect(
      evalJth("spin;", { timeout: 50, operators: { spin } })
    ).rejects.toThrow(TIMED_OUT);
  });

  it("leaves no deadline behind on a persistent context", async () => {
    const ctx = new JthContext({ timeout: 50 });
    await expect(ctx.eval("#[ ] 1000000000000 times;")).rejects.toThrow(TIMED_OUT);
    ctx.clear();
    await new Promise((r) => setTimeout(r, 60));
    const { value } = await ctx.eval("0 #[ ++ ] 3 times;", { timeout: 0 });
    expect(value).toBe(3);
  }, 20_000);
});
