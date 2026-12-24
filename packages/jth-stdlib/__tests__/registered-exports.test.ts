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

// Operator exports that no jth program can reach. Issue #61 decided to keep
// them exported and unregistered until configured operators can take more than
// one argument (issue #78): `configured()` in register.ts pops a single value.
// Wiring one means deleting its name here; this list must only ever get shorter.
const UNREGISTERED_PENDING_61 = [
  // stack-ops
  "hold",
  "seed",
  // dict-ops
  "drill",
  "drillSet",
  "set",
  // string-ops
  "replace",
  "slice",
  "substring",
];

describe("stdlib exports vs. the operator registry (issue #61)", () => {
  it("every exported function is registered, a helper, or listed as pending", () => {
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

    expect(unregistered).toEqual([...HELPERS, ...UNREGISTERED_PENDING_61].sort());
  });
});
