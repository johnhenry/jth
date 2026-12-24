---
"@johnhenry/jth-stdlib": minor
---

New iterator operators: `take(n)` limits an iterator to its first n values and closes its source, and `lazy-map` / `lazy-filter` apply a block to each value only when it is pulled. All three return a new iterator and accept iterators or iterables. Blocks of the lazy operators must be synchronous; an async block throws with `code: "ASYNC_BLOCK"`. Array `map` and `filter` are unchanged. `jth-stdlib` now depends on `@johnhenry/iteration`. (#73)
