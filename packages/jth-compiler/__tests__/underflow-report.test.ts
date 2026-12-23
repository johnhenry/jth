import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { transform } from "../src/transform.ts";

// Lives under the package so bare "@johnhenry/jth-*" imports resolve via the workspace.
const TMP_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("compiled entry point reports stack underflow like other jth errors", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  function runCompiled(src: string) {
    const dir = mkdtempSync(join(TMP_ROOT, ".tmp-underflow-"));
    dirs.push(dir);
    const file = join(dir, "prog.mjs");
    writeFileSync(file, transform(src, { preamble: true }), "utf-8");
    return spawnSync(process.execPath, [file], { encoding: "utf-8", timeout: 30_000 });
  }

  it("prints 'StackUnderflowError at line:col: message' and exits 1", () => {
    const r = runCompiled("1 2 +;\nclear +;");
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/^StackUnderflowError at 2:\d+: /);
    expect(r.stderr).not.toContain("Node.js v");
  });

  it("omits the position when a :name definition underflows", () => {
    const r = runCompiled(":x;");
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/^StackUnderflowError: /);
    expect(r.stderr).not.toContain("Node.js v");
  });
});
