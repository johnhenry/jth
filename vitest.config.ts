import { defineConfig } from "vitest/config";

// Three projects, so the fast loop and the slow suites can be run apart:
//   unit  - packages/*/__tests__        (npm run test:unit)
//   e2e   - test/e2e, the built CLI     (npm run test:e2e)
//   smoke - test/smoke, pack + install  (npm run test:smoke; slow, needs network)
// A bare `vitest run` (what `npm test` does after building) runs all three.
export default defineConfig({
  test: {
    // Several integration tests (packages/jth-cli/__tests__/run.test.ts,
    // test/e2e/**) spawn real `node` subprocesses to compile/bundle/run
    // .jth programs end-to-end. Under full-suite parallel load these
    // legitimately take longer than vitest's 5000ms default, causing
    // flaky timeouts on otherwise-passing tests. Each spawn already has
    // its own internal timeout (up to 60000ms) to catch true hangs, so
    // raising the outer per-test timeout here just removes false-positive
    // failures without weakening hang detection.
    testTimeout: 20000,
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["packages/*/__tests__/**/*.test.{ts,mjs}"],
        },
      },
      {
        extends: true,
        test: {
          name: "e2e",
          include: ["test/e2e/**/*.test.{ts,mjs}"],
        },
      },
      {
        extends: true,
        test: {
          name: "smoke",
          include: ["test/smoke/**/*.test.{ts,mjs}"],
        },
      },
    ],
  },
});
