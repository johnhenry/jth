# @johnhenry/jth-repl

## 0.1.1

### Patch Changes

- 00424ea: Configured operators can take several arguments. A compiled program now tells the operator how many arguments were written in the parentheses, and eight stdlib operators that were exported but unreachable use it: `hold(value)`, `seed(value ...)`, `replace(search replacement)`, `slice(start end?)`, `substring(start end?)`, `set(key value)`, `drill(key ...)` and `drillSet(key ... value)`. Writing one without parentheses, or with the wrong number of arguments, throws with `code: "CONFIG_ARGS"`. `set`, `drill` and `drillSet` are not available in the `"restricted"` sandbox, like `get`. (#78)

  A block written as a config argument, `name(#[ ... ])`, now arrives as the block itself. It used to arrive wrapped in a function that pushed the block, so running it once did nothing useful.

- adfbd57: Thirteen stdlib operators that were exported but unreachable from jth programs are now registered: `keepHalf`, `dropHalf`, `cycle(n)`, `recycle(n)`, `drain(n)`, `get(key)`, `hasKey(key)` (alias `has-key`), `split(sep)`, `join(sep)`, `variance`, `sample-variance`, `stddev` and `sample-stddev`. The JavaScript exports are unchanged. `get` is not available in the `"restricted"` sandbox, because it can read inherited host properties. (#61)
- Updated dependencies [8ebb97e]
- Updated dependencies [00424ea]
- Updated dependencies [00424ea]
- Updated dependencies [58a25de]
- Updated dependencies [adfbd57]
  - @johnhenry/jth-runtime@0.1.2
  - @johnhenry/jth-compiler@0.2.0
  - @johnhenry/jth-eval@0.1.1
  - @johnhenry/jth-stdlib@0.2.0

## 0.1.0

### Minor Changes

- 3d3d617: Add a `--sandbox[=mode]` flag to `jth run` (file or `-c`) and `jth repl`. A bare `--sandbox` means `restricted`; `bare` (no stdlib) and a comma-separated operator allowlist are also accepted, and an invalid value is an error (fails closed). `jth run --sandbox` prints the final stack, one item per line. `startRepl()` now accepts `CreateEvaluatorOptions`, and the sandboxed evaluator no longer swallows output from allow-listed printing ops.

### Patch Changes

- Updated dependencies [5b6f71e]
- Updated dependencies [33f0179]
- Updated dependencies [870ac31]
- Updated dependencies [33f0179]
  - @johnhenry/jth-types@0.1.0
  - @johnhenry/jth-runtime@0.1.0
  - @johnhenry/jth-stdlib@0.1.0
  - @johnhenry/jth-eval@0.1.0
  - @johnhenry/jth-compiler@0.1.0
