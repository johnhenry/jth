# @johnhenry/jth-runtime

## 0.1.2

### Patch Changes

- 8ebb97e: Blocks given to `h-tag`, `h-frag` and `h-<tag>` run on a child of the calling stack, so they keep the run's output capture and its time limit. In a browser, output printed in such a block after an `await` used to go to the console instead of the run's `output`. The `jth-runtime` README describes loading the packages in a browser without a bundler. (#83)

  The `captureLog` / `captureOutput` docs say what is captured: the printing operators, not `console.log` calls in inline JS. (#28)

- 00424ea: Configured operators can take several arguments. A compiled program now tells the operator how many arguments were written in the parentheses, and eight stdlib operators that were exported but unreachable use it: `hold(value)`, `seed(value ...)`, `replace(search replacement)`, `slice(start end?)`, `substring(start end?)`, `set(key value)`, `drill(key ...)` and `drillSet(key ... value)`. Writing one without parentheses, or with the wrong number of arguments, throws with `code: "CONFIG_ARGS"`. `set`, `drill` and `drillSet` are not available in the `"restricted"` sandbox, like `get`. (#78)

  A block written as a config argument, `name(#[ ... ])`, now arrives as the block itself. It used to arrive wrapped in a function that pushed the block, so running it once did nothing useful.

- 58a25de: - `timeoutMs` / `timeout` now applies to synchronous programs: `processN` and the `times` / `while` / `until` operators stop once the limit has passed, and a run that finishes late rejects instead of resolving (`Stack#checkDeadline`).
  - `..` can be written in source; it used to lex as two `.` operators.
  - Stack underflow in a compiled program prints `StackUnderflowError at line:col: message` and exits 1 instead of dumping a Node stack trace.
  - `jth-runtime` no longer imports `node:async_hooks` statically, so it loads in a browser without a shim.
  - The `$$` description says what it does: it runs the items of an array.

## 0.1.1

### Patch Changes

- 5f090df: Fix `run(..., { captureLog: true })` losing output after the first `await` in browsers and Workers, where AsyncLocalStorage is shimmed. The capture sink is now attached explicitly to the run's stack (`Stack._sink`, inherited by the new `Stack#child()`), `peek`/`peek-all` write through the new `emitTo(stack, ...)`, and AsyncLocalStorage remains only as a fallback. Closes #68.

## 0.1.0

### Minor Changes

- 5b6f71e: Add a single source of per-operator documentation. `registry.set(name, fn, { description, arity? })` records it; `registry.info(name)`, `registry.infos()` and `registry.dynamicInfos()` read it, and `getMeta(fn)` now returns `description` and `arity` for registered operators (timing annotations unchanged). Every built-in `jth-stdlib` and `jth-html` operator is documented (enforced by a test), the CLI gains `jth help <op>` / `jth help --ops`, and `docs/operators.md` is generated from the registry (`npm run docs:ops`).
- 33f0179: Security: the `jth-eval` sandbox now fails closed. An unrecognized `sandbox` value (a typo such as `"Restricted"`, `null`, a value read from config) used to fall through to full unrestricted access; it now throws `INVALID_SANDBOX`. `sandbox: "restricted"` is built only from ops registered by `jth-stdlib` (new `stdlibOpNames()`), so ops registered globally by other packages (for example `jth-html`'s `h-raw` / `h-render`) are no longer admitted; allow-list them explicitly with `sandbox: [...]`.

  Fixes from the post-release audit:

  - `run({ captureLog })` no longer replaces the global `console.log`; output of `peek` / `peek-all` is captured per evaluation (new `emit` / `captureOutput` in `jth-runtime`), so concurrent runs and unrelated host logging cannot corrupt each other. Inline-JS `console.log` calls are no longer captured.
  - Compiled programs no longer install a process-wide `uncaughtException` handler when merely imported; the handler is installed only when the module is the process entry point and only reports jth's own errors.
  - The configured operators `keepN(n)`, `retrieve(i)`, `dig(n)` and `bury(n)` are now registered and usable from `.jth` source.

- 33f0179: Add a typed `StackUnderflowError` (extends `JthRuntimeError`, code `STACK_UNDERFLOW`) thrown by `Stack.pop`, `popN`, `swap` and `dup`. It carries `expected`, `actual` and the failing `operator` name (attributed by `processN`); the generated code attaches the source `line`/`column`.

### Patch Changes

- Updated dependencies [5b6f71e]
- Updated dependencies [33f0179]
- Updated dependencies [33f0179]
  - @johnhenry/jth-types@0.1.0
