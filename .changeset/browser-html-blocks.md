---
"@johnhenry/jth-html": patch
"@johnhenry/jth-runtime": patch
"@johnhenry/jth-compiler": patch
"@johnhenry/jth-eval": patch
---

Blocks given to `h-tag`, `h-frag` and `h-<tag>` run on a child of the calling stack, so they keep the run's output capture and its time limit. In a browser, output printed in such a block after an `await` used to go to the console instead of the run's `output`. The `jth-runtime` README describes loading the packages in a browser without a bundler. (#83)

The `captureLog` / `captureOutput` docs say what is captured: the printing operators, not `console.log` calls in inline JS. (#28)
