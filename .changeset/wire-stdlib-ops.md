---
"@johnhenry/jth-stdlib": minor
"@johnhenry/jth-eval": patch
"@johnhenry/jth-repl": patch
---

Thirteen stdlib operators that were exported but unreachable from jth programs are now registered: `keepHalf`, `dropHalf`, `cycle(n)`, `recycle(n)`, `drain(n)`, `get(key)`, `hasKey(key)` (alias `has-key`), `split(sep)`, `join(sep)`, `variance`, `sample-variance`, `stddev` and `sample-stddev`. The JavaScript exports are unchanged. `get` is not available in the `"restricted"` sandbox, because it can read inherited host properties. (#61)
