---
"@johnhenry/jth-compiler": patch
"@johnhenry/jth-runtime": patch
"@johnhenry/jth-stdlib": patch
"@johnhenry/jth-eval": patch
---

- `timeoutMs` / `timeout` now applies to synchronous programs: `processN` and the `times` / `while` / `until` operators stop once the limit has passed, and a run that finishes late rejects instead of resolving (`Stack#checkDeadline`).
- `..` can be written in source; it used to lex as two `.` operators.
- Stack underflow in a compiled program prints `StackUnderflowError at line:col: message` and exits 1 instead of dumping a Node stack trace.
- `jth-runtime` no longer imports `node:async_hooks` statically, so it loads in a browser without a shim.
- The `$$` description says what it does: it runs the items of an array.
