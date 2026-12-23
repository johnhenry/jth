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

// Operator exports that no jth program can reach, because nothing passes
// them to the registry. Issue #61 tracks the wire-or-remove decision for
// each one. Wiring or removing an op means deleting its name here; this
// list must only ever get shorter.
const UNREGISTERED_PENDING_61 = [
  // stack-ops
  "cycle",
  "dropHalf",
  "hold",
  "keepHalf",
  "recycle",
  "seed",
  // dict-ops
  "drill",
  "drillSet",
  "get",
  "hasKey",
  "set",
  // string-ops
  "join",
  "replace",
  "slice",
  "split",
  "substring",
  // statistics
  "populationStdDev",
  "populationVariance",
  "sampleStdDev",
  "sampleVariance",
  // iterator-ops
  "drain",
];

describe("stdlib exports vs. the operator registry (issue #61)", () => {
  it("every exported function is registered, a helper, or listed as pending", () => {
    const names = registry.names();
    const registeredFns = new Set(names.map((n) => registry.resolve(n)));
    const unregistered = Object.entries(stdlib)
      .filter(([, value]) => typeof value === "function")
      // Registered directly (possibly under another name, e.g. `ifOp` as `if`).
      .filter(([, value]) => !registeredFns.has(value as never))
      // Registered under its own name through an adapter (keepN, retrieve, dig, bury).
      .filter(([name]) => !names.includes(name))
      .map(([name]) => name)
      .sort();

    expect(unregistered).toEqual([...HELPERS, ...UNREGISTERED_PENDING_61].sort());
  });
});
