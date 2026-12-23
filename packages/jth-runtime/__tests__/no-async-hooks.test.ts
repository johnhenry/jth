import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const fx = (f: string) => fileURLToPath(new URL(`./fixtures/${f}`, import.meta.url));

describe("loading without node:async_hooks (bare browser)", () => {
  it("imports the built runtime without resolving async_hooks, and still captures output", () => {
    const r = spawnSync(
      process.execPath,
      ["--import", fx("no-async-hooks-register.mjs"), fx("capture-without-als.mjs")],
      { encoding: "utf8", cwd: fileURLToPath(new URL("..", import.meta.url)) }
    );
    expect(r.stderr).toBe("");
    expect(JSON.parse(r.stdout.trim())).toEqual({ captured: ["inside"], printed: false });
  });
});
