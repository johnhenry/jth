import { describe, it, expect } from "vitest";
import { registry } from "@johnhenry/jth-runtime";
import * as stdlib from "../src/index.ts";

// Function exports that are not operators and are not meant to be registered.
const HELPERS = [
  "BreakSignal",
  "hyperoperation",
  "operatorReferenceMarkdown",
  "registerAll",
  "registerDynamicOps",
  "registerHyperops",
  "stdlibOpNames",
  "typeName",
];

describe("stdlib exports vs. the operator registry (issue #61)", () => {
  it("every exported function is registered or a helper", () => {
    const names = registry.names();
    const registeredFns = new Set(names.map((n) => registry.resolve(n)));
    const unregistered = Object.entries(stdlib)
      .filter(([, value]) => typeof value === "function")
      // Registered directly (possibly under another name, e.g. `ifOp` as `if`).
      .filter(([, value]) => !registeredFns.has(value as never))
      // Registered under its own name through an adapter (keepN, get, split, ...).
      .filter(([name]) => !names.includes(name))
      .map(([name]) => name)
      .sort();

    expect(unregistered).toEqual([...HELPERS].sort());
  });
});
