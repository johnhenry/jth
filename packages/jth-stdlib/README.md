# jth-stdlib

[![npm version](https://img.shields.io/npm/v/%40johnhenry%2Fjth-stdlib.svg)](https://www.npmjs.com/package/@johnhenry/jth-stdlib)
[![license](https://img.shields.io/npm/l/%40johnhenry%2Fjth-stdlib.svg)](../../LICENSE)

> Previously published as `jth-stdlib@0.4.0`.

Standard library of operators for the jth language. Importing this package registers all built-in operators into the global `@johnhenry/jth-runtime` registry.

## Installation

```bash
npm install @johnhenry/jth-stdlib
```

## Operator Categories

| Category         | Examples                                           |
|------------------|----------------------------------------------------|
| Arithmetic       | `+`, `-`, `*`, `/`, `%`, `**`, `++`, `--`, etc.    |
| Stack            | `swap`, `dup`, `drop`, `over`, `rot`, `peek`, `cycle(n)`, `keepHalf`, etc. |
| Comparison       | `=`, `==`, `!=`, `<`, `>`, `<=`, `>=`, `<=>`, `eq?`, `lt?`, etc. |
| Logic            | `&&`, `\|\|`, `~~`, `not`, `xor`, `nand`, `nor`   |
| Control flow     | `if`, `elseif`, `else`, `times`, `while`, `until`, `break`, `when`, etc. |
| Error handling   | `try`, `throw`, `error?`                           |
| String           | `strcat`, `strseq`, `upper`, `lower`, `trim`, `len`, `starts?`, `ends?`, `split(sep)`, `join(sep)`, `slice(start end?)`, `replace(search replacement)` |
| Type             | `typeof`, `number?`, `string?`, `array?`, `nil?`, `empty?`, `contains?` |
| Array            | `push`, `pop`, `shift`, `unshift`, `map`, `filter`, `reduce`, `fold`, `bend` |
| Dictionary       | `keys`, `values`, `entries`, `merge`, `record`, `get(key)`, `hasKey(key)`, `set(key value)`, `drill(key ...)`, `drillSet(key ... value)` |
| Serialization    | `into-json`, `from-json`, `into-lines`, `from-lines` |
| Combinators      | `each`, `fanout`, `zip`, `compose`                 |
| Async            | `_` (await), `__` (Promise.all)                    |
| Meta             | `$` (execute), `$$` (execute-spread), `<<-`, `->>`  |
| Iterator         | `iter`, `next`, `..` (exhaust), `drain(n)`, `take(n)`, `lazy-map`, `lazy-filter` |
| Sequences        | `fibonacci`                                        |
| Statistics       | `mean`, `median`, `mode`, `modes`, `variance`, `sample-variance`, `stddev`, `sample-stddev` |
| Hyperoperations  | `***`, `****`, etc. (variadic hyperoperators)       |
| Dynamic          | Pattern-based operators (e.g., `2+`, `3*`)         |

## Usage

```js
// Simply import to register all operators
import "@johnhenry/jth-stdlib";

// Operators are now available in the global registry
import { Stack, processN, registry } from "@johnhenry/jth-runtime";

const stack = new Stack();
await processN(stack, [10, 3, registry.resolve("-")]);
console.log(stack.peek()); // 7
```

The standard library is automatically imported by compiled jth programs. You only need to import it explicitly when using `@johnhenry/jth-runtime` directly from JavaScript.

---

See the root [README](../../README.md) for a complete operator reference and jth language documentation.
