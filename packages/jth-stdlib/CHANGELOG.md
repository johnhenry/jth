# @johnhenry/jth-stdlib

## 0.2.0

### Minor Changes

- 00424ea: Configured operators can take several arguments. A compiled program now tells the operator how many arguments were written in the parentheses, and eight stdlib operators that were exported but unreachable use it: `hold(value)`, `seed(value ...)`, `replace(search replacement)`, `slice(start end?)`, `substring(start end?)`, `set(key value)`, `drill(key ...)` and `drillSet(key ... value)`. Writing one without parentheses, or with the wrong number of arguments, throws with `code: "CONFIG_ARGS"`. `set`, `drill` and `drillSet` are not available in the `"restricted"` sandbox, like `get`. (#78)

  A block written as a config argument, `name(#[ ... ])`, now arrives as the block itself. It used to arrive wrapped in a function that pushed the block, so running it once did nothing useful.

- 00424ea: New iterator operators: `take(n)` limits an iterator to its first n values and closes its source, and `lazy-map` / `lazy-filter` apply a block to each value only when it is pulled. All three return a new iterator and accept iterators or iterables. Blocks of the lazy operators must be synchronous; an async block throws with `code: "ASYNC_BLOCK"`. Array `map` and `filter` are unchanged. `jth-stdlib` now depends on `@johnhenry/iteration`. (#73)
- adfbd57: Thirteen stdlib operators that were exported but unreachable from jth programs are now registered: `keepHalf`, `dropHalf`, `cycle(n)`, `recycle(n)`, `drain(n)`, `get(key)`, `hasKey(key)` (alias `has-key`), `split(sep)`, `join(sep)`, `variance`, `sample-variance`, `stddev` and `sample-stddev`. The JavaScript exports are unchanged. `get` is not available in the `"restricted"` sandbox, because it can read inherited host properties. (#61)

### Patch Changes

- 58a25de: - `timeoutMs` / `timeout` now applies to synchronous programs: `processN` and the `times` / `while` / `until` operators stop once the limit has passed, and a run that finishes late rejects instead of resolving (`Stack#checkDeadline`).
  - `..` can be written in source; it used to lex as two `.` operators.
  - Stack underflow in a compiled program prints `StackUnderflowError at line:col: message` and exits 1 instead of dumping a Node stack trace.
  - `jth-runtime` no longer imports `node:async_hooks` statically, so it loads in a browser without a shim.
  - The `$$` description says what it does: it runs the items of an array.
- Updated dependencies [8ebb97e]
- Updated dependencies [00424ea]
- Updated dependencies [58a25de]
  - @johnhenry/jth-runtime@0.1.2

## 0.1.1

### Patch Changes

- 5f090df: Fix `run(..., { captureLog: true })` losing output after the first `await` in browsers and Workers, where AsyncLocalStorage is shimmed. The capture sink is now attached explicitly to the run's stack (`Stack._sink`, inherited by the new `Stack#child()`), `peek`/`peek-all` write through the new `emitTo(stack, ...)`, and AsyncLocalStorage remains only as a fallback. Closes #68.
- Updated dependencies [5f090df]
  - @johnhenry/jth-runtime@0.1.1

## 0.1.0

### Minor Changes

- 5b6f71e: Add a single source of per-operator documentation. `registry.set(name, fn, { description, arity? })` records it; `registry.info(name)`, `registry.infos()` and `registry.dynamicInfos()` read it, and `getMeta(fn)` now returns `description` and `arity` for registered operators (timing annotations unchanged). Every built-in `jth-stdlib` and `jth-html` operator is documented (enforced by a test), the CLI gains `jth help <op>` / `jth help --ops`, and `docs/operators.md` is generated from the registry (`npm run docs:ops`).
- 33f0179: Security: the `jth-eval` sandbox now fails closed. An unrecognized `sandbox` value (a typo such as `"Restricted"`, `null`, a value read from config) used to fall through to full unrestricted access; it now throws `INVALID_SANDBOX`. `sandbox: "restricted"` is built only from ops registered by `jth-stdlib` (new `stdlibOpNames()`), so ops registered globally by other packages (for example `jth-html`'s `h-raw` / `h-render`) are no longer admitted; allow-list them explicitly with `sandbox: [...]`.

  Fixes from the post-release audit:

  - `run({ captureLog })` no longer replaces the global `console.log`; output of `peek` / `peek-all` is captured per evaluation (new `emit` / `captureOutput` in `jth-runtime`), so concurrent runs and unrelated host logging cannot corrupt each other. Inline-JS `console.log` calls are no longer captured.
  - Compiled programs no longer install a process-wide `uncaughtException` handler when merely imported; the handler is installed only when the module is the process entry point and only reports jth's own errors.
  - The configured operators `keepN(n)`, `retrieve(i)`, `dig(n)` and `bury(n)` are now registered and usable from `.jth` source.

### Patch Changes

- Updated dependencies [5b6f71e]
- Updated dependencies [33f0179]
- Updated dependencies [33f0179]
  - @johnhenry/jth-types@0.1.0
  - @johnhenry/jth-runtime@0.1.0
