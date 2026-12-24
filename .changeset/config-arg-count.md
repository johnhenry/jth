---
"@johnhenry/jth-compiler": minor
"@johnhenry/jth-stdlib": minor
"@johnhenry/jth-runtime": patch
"@johnhenry/jth-eval": patch
"@johnhenry/jth-repl": patch
---

Configured operators can take several arguments. A compiled program now tells the operator how many arguments were written in the parentheses, and eight stdlib operators that were exported but unreachable use it: `hold(value)`, `seed(value ...)`, `replace(search replacement)`, `slice(start end?)`, `substring(start end?)`, `set(key value)`, `drill(key ...)` and `drillSet(key ... value)`. Writing one without parentheses, or with the wrong number of arguments, throws with `code: "CONFIG_ARGS"`. `set`, `drill` and `drillSet` are not available in the `"restricted"` sandbox, like `get`. (#78)

A block written as a config argument, `name(#[ ... ])`, now arrives as the block itself. It used to arrive wrapped in a function that pushed the block, so running it once did nothing useful.
