# @johnhenry/jth-html

## 0.1.1

### Patch Changes

- 8ebb97e: Blocks given to `h-tag`, `h-frag` and `h-<tag>` run on a child of the calling stack, so they keep the run's output capture and its time limit. In a browser, output printed in such a block after an `await` used to go to the console instead of the run's `output`. The `jth-runtime` README describes loading the packages in a browser without a bundler. (#83)

  The `captureLog` / `captureOutput` docs say what is captured: the printing operators, not `console.log` calls in inline JS. (#28)

- Updated dependencies [8ebb97e]
- Updated dependencies [00424ea]
- Updated dependencies [58a25de]
  - @johnhenry/jth-runtime@0.1.2

## 0.1.0

### Minor Changes

- 5b6f71e: Add a single source of per-operator documentation. `registry.set(name, fn, { description, arity? })` records it; `registry.info(name)`, `registry.infos()` and `registry.dynamicInfos()` read it, and `getMeta(fn)` now returns `description` and `arity` for registered operators (timing annotations unchanged). Every built-in `jth-stdlib` and `jth-html` operator is documented (enforced by a test), the CLI gains `jth help <op>` / `jth help --ops`, and `docs/operators.md` is generated from the registry (`npm run docs:ops`).

### Patch Changes

- Updated dependencies [5b6f71e]
- Updated dependencies [33f0179]
- Updated dependencies [33f0179]
  - @johnhenry/jth-runtime@0.1.0
