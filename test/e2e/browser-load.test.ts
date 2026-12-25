/**
 * The published files of every package except the CLI and the REPL must load
 * in a browser from a raw CDN: no Node built-in, no bundler, no shim (#83).
 */
import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const fx = (f: string) => fileURLToPath(new URL(`./fixtures/${f}`, import.meta.url));

function runFixture(...nodeArgs: string[]) {
  const r = spawnSync(process.execPath, [...nodeArgs, fx("browser-load.mjs")], {
    encoding: "utf8",
    timeout: 60_000,
  });
  expect(r.stderr).toBe("");
  return JSON.parse(r.stdout.trim());
}

const expected = {
  outputs: [
    ["a1", "a2", "a3", "a4", "a5"],
    ["b1", "b2", "b3", "b4", "b5"],
  ],
  leaked: [],
  evaluated: 7,
};

describe("built packages without Node built-ins", () => {
  it("load, evaluate, and keep concurrent captured runs apart", () => {
    expect(runFixture("--import", fx("no-builtins-register.mjs"))).toEqual(expected);
  });

  it("behave the same in plain Node", () => {
    expect(runFixture()).toEqual(expected);
  });
});
