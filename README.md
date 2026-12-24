# jth

[![npm version](https://img.shields.io/npm/v/%40johnhenry%2Fjth.svg)](https://www.npmjs.com/package/@johnhenry/jth)
[![CI](https://github.com/johnhenry/jth/actions/workflows/ci.yml/badge.svg)](https://github.com/johnhenry/jth/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/%40johnhenry%2Fjth.svg)](LICENSE)

Full documentation: [opensource.johnhenry.me/jth](https://opensource.johnhenry.me/jth/)

<img src="scorecard.png" width="100%">

A stack-based programming language that compiles to JavaScript.

```jth
"Hello, World!" peek;
```

In jth, values are pushed onto a stack. Operators pop their arguments off the stack, do their work, and push results back. It is a simple model that turns out to be surprisingly powerful.

## Contents

- [Quick Start](#quick-start)
- [Language Tutorial](#language-tutorial)
- [Operator Reference](#operator-reference)
- [CLI Reference](#cli-reference)
- [Which package do I want?](#which-package-do-i-want)
- [Project Structure](#project-structure)
- [Security model](#security-model)
- [Development](#development)

## Quick Start

### Install

```bash
npm install -g @johnhenry/jth
```

(The npm package is `@johnhenry/jth`; the installed binary is `jth`.
Previously published as `jth-lang@0.4.0`, itself renamed from
`jth-cli@0.1.0`.)

### Run a program

```bash
jth run hello.jth
```

### Run inline code

```bash
jth run -c '2 3 + peek;'
# Output: 5
```

### Compile to JavaScript

```bash
jth compile program.jth output.mjs
```

### Start the REPL

```bash
jth repl
```

(Bare `jth` with no arguments prints help.)

REPL dot-commands: `.help`, `.peek`, `.count`, `.clear`, `.stack`, `.exit`

The REPL and `jth run -c` are **unsandboxed by default** — inline JS
(`((...))`) has full access to `process`, the filesystem, and the network.
Pass `--sandbox` to opt in from the command line:

```bash
jth run --sandbox -c '1 2 + 3 *;'     # prints the final stack: 9
jth run --sandbox=bare -c '1;'        # no stdlib operators at all
jth run --sandbox=peek,+ -c '1 2 + peek;'   # explicit operator allowlist
jth repl --sandbox
```

`--sandbox` (alone) means `--sandbox=restricted`: pure stdlib only (no
`peek`/`peek-all`/`get`/`set`/`drill`/`drillSet`), inline JS and `::name` rejected at compile time. Because
`peek` is unavailable there, `jth run --sandbox` prints the final stack, one
item per line. An invalid mode (for example an empty `--sandbox=`) is an
error, never a silent fallback to unsandboxed execution.

Embedding jth evaluation programmatically for untrusted input? Use
`createEvaluator({ sandbox: ... })` from `@johnhenry/jth-repl`, or
`@johnhenry/jth-eval` directly — see [jth-repl's
README](packages/jth-repl/README.md#sandboxing-opt-in) for details.

---

## Language Tutorial

### Values and the Stack

Every value you write gets pushed onto the stack:

```jth
42;       // stack: [42]
"hello";  // stack: [42, "hello"]
true;     // stack: [42, "hello", true]
```

The `peek` operator logs the top of the stack without removing it. The `peek-all` operator logs the entire stack.

```jth
42 peek;     // logs: 42, stack: [42]
1 2 3 peek-all; // logs: 1 2 3, stack: [1, 2, 3]
```

Supported value types:

| Type        | Examples                         |
|-------------|----------------------------------|
| Numbers     | `1`, `3.14`, `0xFF`, `-5`        |
| Strings     | `"hello"`, `'world'`, `` `tmpl` `` |
| Booleans    | `true`, `false`                  |
| Null/Undef  | `null`, `undefined`              |
| Arrays      | `[1 2 3]` (space-separated)      |
| Objects     | `{ "key" "value" "k2" 42 }`     |

Semicolons separate statements.

### Arithmetic and Operators

Operators pop their arguments from the stack and push back the result:

```jth
2 3 +;   // stack: [5]       — pops 2 and 3, pushes 5
10 3 -;  // stack: [7]       — pops 10 and 3, pushes 7
4 5 *;   // stack: [20]
15 4 /;  // stack: [3.75]
17 5 %;  // stack: [2]       — modulo
2 8 **;  // stack: [256]     — exponentiation
```

You can chain operations. The stack carries values forward:

```jth
2 3 + 4 *;  // (2 + 3) * 4 = 20, stack: [20]
```

### Stack Manipulation

These operators rearrange what is on the stack:

```jth
5 dupe;      // stack: [5, 5]       — duplicate the top
3 7 swap;    // stack: [7, 3]       — swap top two
1 2 3 drop;  // stack: [1, 2]       — discard the top
1 2 3 count; // stack: [1, 2, 3, 3] — push the stack depth
clear;       // stack: []           — empty the stack
```

`reverse` reverses the entire stack. `copy` duplicates the entire stack. `collect` gathers all items into an array.

### Blocks and Definitions

A block is an anonymous function wrapped in `#[ ]`. It operates on the stack when executed:

```jth
#[ dupe * ] :square;   // define "square" as an operator
5 square peek;         // 25
```

`:name` pops the top of the stack and registers it as a named operator. Blocks become callable operators; plain values (numbers, strings) are pushed onto the stack when the operator is used.

```jth
3.14159 :PI;
PI peek;   // 3.14159 — PI pushes the value onto the stack
```

`::name` pops a value into a JavaScript `const`. This is primarily used for interop with inline JS — it is *not* accessible as a jth operator name.

### Control Flow

**if** — pops a condition, a true-block, and a false-block:

```jth
// Syntax: #[ false-block ] #[ true-block ] condition if

#[ "odd" ] #[ "even" ] 10 2 % 0 = if peek;
// 10 % 2 = 0, 0 = 0 is true, so "even" is printed
```

The order on the stack before `if` executes is: false-block (bottom), true-block, condition (top). In code you write the false-block first, then the true-block, then the condition.

**if/elseif/else chains** — flat conditional chaining without nesting:

```jth
dupe 15 % 0 = #[ drop "FizzBuzz" ] swap if
dupe 3 % 0 = #[ drop "Fizz" ] swap elseif
dupe 5 % 0 = #[ drop "Buzz" ] swap elseif
#[ ] else
```

`if` in 2-arg mode starts a chain. `elseif` checks additional conditions. `else` is the fallback. Only the first matching branch executes.

**times** — runs a block N times:

```jth
#[ "hi" peek ] 3 times;
// logs "hi" three times
```

**when** — keeps a value only if the condition is truthy:

```jth
42 true when;    // stack: [42]
42 false when;   // stack: []
```

### Error Handling

**try** wraps a block and catches any error:

```jth
#[ "oops" throw ] try;   // stack: [Error("oops")]
error? peek;              // true
```

**throw** pops a message and throws an error. **error?** checks whether the top of the stack is an Error.

### Arrays

Arrays use square brackets with space-separated values:

```jth
[1 2 3] peek;         // [1, 2, 3]
[1 2 3] 4 push peek;  // [1, 2, 3, 4]
[1 2 3] ...;       // spreads onto stack: 1, 2, 3
```

Array operators include `push`, `pop`, `shift`, `unshift`, `flatten`, `suppose` (add to collection), `...` (spread), and `collect` (gather stack into array).

### Strings

```jth
"hello" upper peek;              // "HELLO"
"hello" "world" strcat peek;     // "helloworld"
"hello world" len peek;          // 11
"  hello  " trim peek;           // "hello"
```

### Objects

Objects use `{ }` with alternating key-value pairs:

```jth
{ "name" "jth" "version" 2 } peek;
// { name: "jth", version: 2 }

{ "a" 1 "b" 2 } keys peek;      // ["a", "b"]
{ "a" 1 "b" 2 } values peek;    // [1, 2]
```

### Comments

Both `//` and `#` start comments. `//` also acts as a statement terminator:

```jth
42 peek  // this logs 42
7 peek   // and this logs 7
```

### Imports and Exports

Import operators from another jth file:

```jth
::import "./math.jth" { square cube };
5 square peek;   // 25
```

Export operators from a module:

```jth
#[ dupe * ] :square;
#[ dupe dupe * * ] :cube;
::export square cube;
```

### Operators with arguments

Some operators take arguments in parentheses, separated by spaces: `slice(1 3)`.
The other operands still come from the stack, so `"hello" slice(1 3)` gives
`"el"`. An operator that can take more than one argument must be written with
parentheses; without them it throws (`code: "CONFIG_ARGS"`). A block or operator
name in parentheses is passed as a value, not run: `hold(#[ 2 * ])`, `hold(dup)`.

### Dynamic Operators

Prefix a number to an operator to create a partial application. The semantics are `N op x` — the prefix number comes first:

```jth
10 3+;      // 3 + 10 = 13  (commutative, same either way)
7 2*;       // 2 * 7 = 14   (commutative)
100 10log;  // log base 10 of 100 = 2
8 2log;     // log base 2 of 8 = 3
```

For non-commutative operators, the prefix number is the left operand: `3-` means `3 - x`, `2/` means `2 / x`.

### Inline JavaScript

Double parentheses embed raw JavaScript. The expression's value is pushed, unless it is a function: a function is run as an operator and receives the stack. To name a JavaScript function as an operator, wrap it in a block:

```jth
((Math.random())) peek;           // random number
#[ ((s => s.push(s.pop() * 2))) ] :double;
5 double peek;                    // 10
```

### Async

`_` awaits a promise. `__` runs Promise.all on all items on the stack:

```jth
((fetch("https://api.example.com/data"))) _ peek;
```

---

## Operator Reference

> Every built-in operator is also described in code (name, arity, description). Run `jth help <op>` or `jth help --ops`, or see the generated [docs/operators.md](docs/operators.md) (`npm run docs:ops` regenerates it).

### Arithmetic

| Operator | Description | Example |
|----------|-------------|---------|
| `+` / `plus` | Addition | `2 3 +` => `5` |
| `-` / `minus` | Subtraction | `10 3 -` => `7` |
| `*` / `mul` | Multiplication | `4 5 *` => `20` |
| `/` / `div` | Division | `15 4 /` => `3.75` |
| `%` / `mod` | Modulo | `17 5 %` => `2` |
| `%%` | Remainder | `-17 5 %%` => `-2` |
| `**` / `pow` | Exponentiation | `2 8 **` => `256` |
| `++` | Increment | `5 ++` => `6` |
| `--` | Decrement | `5 --` => `4` |
| `abs` | Absolute value | `-5 abs` => `5` |
| `sqrt` / `√` | Square root | `16 sqrt` => `4` |
| `floor` | Floor | `3.7 floor` => `3` |
| `ceil` | Ceiling | `3.2 ceil` => `4` |
| `round` | Round | `3.5 round` => `4` |
| `trunc` | Truncate | `3.9 trunc` => `3` |
| `log` | Natural logarithm | `1 log` => `0` |
| `⋅` | Multiply (unicode) | `4 5 ⋅` => `20` |
| `÷` | Divide (unicode) | `15 3 ÷` => `5` |

### Variadic Math

| Operator | Description | Example |
|----------|-------------|---------|
| `Σ` | Sum all stack values (variadic) | `1 2 3 Σ` => `6` |
| `Π` | Product of all stack values (variadic) | `2 3 4 Π` => `24` |
| `min` | Minimum of all stack values (variadic) | `3 7 1 min` => `1` |
| `max` | Maximum of all stack values (variadic) | `3 7 1 max` => `7` |

### Stack Manipulation

| Operator | Description | Example |
|----------|-------------|---------|
| `noop` / `∅` | Do nothing | `5 noop` => stack unchanged |
| `clear` | Clear the stack | `1 2 3 clear` => `[]` |
| `...` | Spread (array to stack) | `[1 2 3] ...` => `1 2 3` on stack |
| `drop` | Remove top | `1 2 drop` => `[1]` |
| `dupe` / `dup` | Duplicate top | `5 dupe` => `[5, 5]` |
| `copy` | Duplicate entire stack | `1 2 copy` => `[1, 2, 1, 2]` |
| `swap` | Swap top two | `1 2 swap` => `[2, 1]` |
| `over` | Copy second to top | `1 2 over` => `[1, 2, 1]` |
| `rot` | Rotate third to top | `1 2 3 rot` => `[2, 3, 1]` |
| `cycle(n)` | Move the top item to the bottom, n times | `1 2 3 cycle(1)` => `[3, 1, 2]` |
| `recycle(n)` | Move the bottom item to the top, n times | `1 2 3 recycle(1)` => `[2, 3, 1]` |
| `seed(value ...)` | Push the values if the stack is empty | `seed(1 2)` => `1 2` |
| `hold(value)` | Push an operator or block without running it | `5 hold(dup) apply` => `5 5` |
| `keepHalf` | Keep the bottom half (odd middle item kept) | `1 2 3 keepHalf` => `[1, 2]` |
| `dropHalf` | Drop the top half (odd middle item dropped) | `1 2 3 dropHalf` => `[1]` |
| `reverse` | Reverse stack | `1 2 3 reverse` => `[3, 2, 1]` |
| `count` / `depth` | Push stack depth | `1 2 count` => `[1, 2, 2]` |
| `collect` | All items to array | `1 2 3 collect` => `[[1, 2, 3]]` |
| `peek` | Peek/log top | `42 peek` => logs `42` |
| `peek-all` | View/log all | `1 2 peek-all` => logs `1 2` |

### Comparison

| Operator | Description | Example |
|----------|-------------|---------|
| `=` / `eq?` | Strict equal | `3 3 =` => `true` |
| `==` | Loose equal | `3 "3" ==` => `true` |
| `!=` / `ne?` | Not equal | `3 4 !=` => `true` |
| `<` / `lt?` | Less than | `2 5 <` => `true` |
| `<=` / `le?` | Less than or equal | `3 3 <=` => `true` |
| `>` / `gt?` | Greater than | `5 2 >` => `true` |
| `>=` / `ge?` | Greater than or equal | `3 3 >=` => `true` |
| `<=>` | Spaceship (three-way) | `3 5 <=>` => `1` |

### Logic

| Operator | Description | Example |
|----------|-------------|---------|
| `&&` | Logical AND | `true false &&` => `false` |
| `\|\|` | Logical OR | `true false \|\|` => `true` |
| `xor` | Exclusive OR | `true false xor` => `true` |
| `nand` | NOT AND | `true true nand` => `false` |
| `nor` | NOT OR | `false false nor` => `true` |
| `~~` / `not` | Logical NOT | `true ~~` => `false` |

### Control Flow

| Operator | Description | Example |
|----------|-------------|---------|
| `if` | Conditional branch (3-arg) | `#[ "no" ] #[ "yes" ] true if` => `"yes"` |
| `if` | Start conditional chain (2-arg) | `#[ "yes" ] true if` |
| `elseif` | Chain conditional | `#[ "alt" ] cond elseif` |
| `else` | Default branch | `#[ "default" ] else` |
| `when` | Keep if truthy | `42 true when` => `42` |
| `drop-when` | Drop if truthy | `42 true drop-when` => `[]` |
| `keep-if` | Keep value if truthy | `42 true keep-if` => `42` |
| `drop-if` | Drop value if truthy | `42 true drop-if` => `[]` |
| `times` | Repeat block N times | `#[ "hi" peek ] 3 times` |
| `while` | Loop while condition truthy | `#[ cond ] #[ body ] while` |
| `until` | Loop until condition truthy | `#[ cond ] #[ body ] until` |
| `break` | Exit current loop | `break` |

### Error Handling

| Operator | Description | Example |
|----------|-------------|---------|
| `try` | Catch errors from block | `#[ "fail" throw ] try` => `Error` |
| `throw` | Throw an error | `"oops" throw` |
| `error?` | Check if top is Error | `err error?` => `true` |

### Strings

| Operator | Description | Example |
|----------|-------------|---------|
| `len` | Length | `"hello" len` => `5` |
| `upper` | Uppercase | `"hi" upper` => `"HI"` |
| `lower` | Lowercase | `"HI" lower` => `"hi"` |
| `trim` | Trim whitespace | `" hi " trim` => `"hi"` |
| `strcat` | Concatenate | `"ab" "cd" strcat` => `"abcd"` |
| `strseq` | Reverse concat | `"ab" "cd" strseq` => `"cdab"` |
| `startsWith` / `starts?` | Starts with prefix? | `"hello" "hel" starts?` => `true` |
| `endsWith` / `ends?` | Ends with suffix? | `"hello" "llo" ends?` => `true` |
| `indexOf` / `index-of` | Index of substring | `"hello" "ell" indexOf` => `1` |
| `split(sep)` | Split into an array | `"a,b" split(",")` => `["a","b"]` |
| `join(sep)` | Join an array into a string | `["a" "b"] join("-")` => `"a-b"` |
| `replace(search replacement)` | Replace the first occurrence | `"a-b-c" replace("-" "+")` => `"a+b-c"` |
| `slice(start end?)` | Part of a string or array | `"hello" slice(1 3)` => `"el"`, `[1 2 3] slice(-1)` => `[3]` |
| `substring(start end?)` | Part of a string | `"hello" substring(1 3)` => `"el"` |

### Type Checking

| Operator | Description | Example |
|----------|-------------|---------|
| `typeof` | Push type string | `42 typeof` => `"number"` |
| `number?` | Is number? | `42 number?` => `true` |
| `string?` | Is string? | `"hi" string?` => `true` |
| `array?` | Is array? | `[1] array?` => `true` |
| `nil?` | Is null/undefined? | `null nil?` => `true` |
| `function?` | Is function? | `#[ ] function?` => `true` |
| `empty?` | Is empty? | `"" empty?` => `true` |
| `contains?` | Contains element? | `[1 2 3] 2 contains?` => `true` |

### Arrays

| Operator | Description | Example |
|----------|-------------|---------|
| `push` | Append to array | `[1 2] 3 push` => `[1,2,3]` |
| `pop` | Remove last (pushes array and item) | `[1 2 3] pop` => `[1,2]` and `3` |
| `shift` | Remove first (pushes array and item) | `[1 2 3] shift` => `[2,3]` and `1` |
| `unshift` | Prepend to array | `[2 3] 1 unshift` => `[1,2,3]` |
| `suppose` | Add to collection | `[1 2] 3 suppose` => `[1,2,3]` |
| `flatten` | Flatten all stack values (variadic) | `[1] [2 3] flatten` => `1 2 3` on stack |
| `map` | Apply block to each element | `[1 2 3] #[ 2 * ] map` => `[2,4,6]` |
| `filter` | Keep elements where block is truthy | `[1 2 3 4] #[ 2 % 0 = ] filter` => `[2,4]` |
| `reduce` | Accumulate with block and init | `[1 2 3] 0 #[ + ] reduce` => `6` |
| `fold` | Alias for reduce (catamorphism) | `[1 2 3] 0 #[ + ] fold` => `6` |
| `bend` | Unfold/anamorphism from seed | `1 #[ 5 <= ] #[ dupe 1 + ] bend` => `[1,2,3,4,5]` |

### Objects / Dictionaries

| Operator | Description | Example |
|----------|-------------|---------|
| `keys` | Get keys | `{ "a" 1 } keys` => `["a"]` |
| `values` | Get values | `{ "a" 1 } values` => `[1]` |
| `entries` | Get entries | `{ "a" 1 } entries` => `[["a",1]]` |
| `merge` | Merge objects | `obj1 obj2 merge` |
| `record` | Build object from stack pairs (variadic) | `1 "a" record` => `{a: 1}` |
| `get(key)` | Property of an object or array | `{ "a" 1 } get("a")` => `1` |
| `set(key value)` | Set a property, in place | `{ "a" 1 } set("b" 2)` => `{a: 1, b: 2}` |
| `drill(key ...)` | Property at the end of a path | `{ "a" { "b" 1 } } drill("a" "b")` => `1` |
| `drillSet(key ... value)` | Set the property at the end of a path, in place | `{ } drillSet("a" "b" 1)` => `{a: {b: 1}}` |
| `hasKey(key)` / `has-key(key)` | Has the property? (own or inherited) | `{ "a" 1 } hasKey("a")` => `true` |

### Serialization

| Operator | Description | Example |
|----------|-------------|---------|
| `into-json` | Stringify to JSON | `{ "a" 1 } into-json` => `'{"a":1}'` |
| `from-json` | Parse JSON string | `'{"a":1}' from-json` => `{a: 1}` |
| `to-json` | Parse JSON (legacy alias for from-json) | `'{"a":1}' to-json` => `{a: 1}` |
| `into-lines` | Join by newline | `["a" "b"] into-lines` => `"a\nb"` |
| `from-lines` | Split by newline | `"a\nb" from-lines` => `["a","b"]` |
| `to-lines` | Split by newline (legacy alias for from-lines) | `"a\nb" to-lines` => `["a","b"]` |

### Async

| Operator | Description | Example |
|----------|-------------|---------|
| `_` | Await a promise | `promise _` |
| `__` | Promise.all (variadic, consumes stack) | `p1 p2 __` |

### Meta / Execution

| Operator | Description | Example |
|----------|-------------|---------|
| `apply` / `exec` | Execute block | `#[ 2 3 + ] apply` => `5` |
| `$` | Execute block (legacy) | `#[ 2 3 + ] $` => `5` |
| `$$` | Run an array's items against the stack | `[2 3 +] $$` => `5` |
| `<<-` | Rewind all | Moves pointer to start |
| `->>` | Skip all | Moves pointer to end |

### Combinators

| Operator | Description | Example |
|----------|-------------|---------|
| `each` | Apply block to each stack item | `1 2 3 #[ 2 * ] each` |
| `fanout` | Run value through multiple blocks | `5 #[ 2 * ] #[ 1 + ] fanout` => `10, 6` |
| `zip` | Pair elements from two arrays | `[1 2] ["a" "b"] zip` => `[[1,"a"],[2,"b"]]` |
| `compose` | Combine blocks into pipeline | `#[ 2 * ] #[ 1 + ] compose` |

### Iterators

| Operator | Description | Example |
|----------|-------------|---------|
| `iter` | Create iterator | `[1 2 3] iter` |
| `next` | Get next value | `iterator next` |
| `..` | Exhaust to array | `iterator ..` |
| `drain(n)` | Pull up to n values, keep the iterator on top | `[1 2 3] iter drain(2)` => `1 2 iterator` |
| `take(n)` | First n values, as a new iterator | `[1 2 3] iter take(2) ..` => `[1,2]` |
| `lazy-map` | Apply a block to each value as it is pulled | `[1 2 3] iter #[ 2 * ] lazy-map ..` => `[2,4,6]` |
| `lazy-filter` | Keep values where the block is truthy, testing them as they are pulled | `[1 2 3 4] iter #[ 2 % 0 = ] lazy-filter ..` => `[2,4]` |

`take`, `lazy-map` and `lazy-filter` accept an iterator or an iterable such as
an array, and nothing runs until the result is pulled with `next`, `drain(n)` or
`..`. The result owns its source and closes it when it finishes, so `take(n)`
makes an endless iterator safe to exhaust. Their blocks must be synchronous: an
async block throws (`code: "ASYNC_BLOCK"`). Array `map` and `filter` still run at
once and accept async blocks.

### Sequences

| Operator | Description | Example |
|----------|-------------|---------|
| `fibonacci` | Fibonacci step | `0 1 fibonacci` => `1 0 1` (pushes b, a, a+b) |

### Statistics

All statistics operators are variadic — they consume the entire stack.

| Operator | Description | Example |
|----------|-------------|---------|
| `mean` / `x̄` | Arithmetic mean | `1 2 3 mean` => `2` |
| `median` | Median value | `1 2 3 median` => `2` |
| `mode` | Most frequent | `1 1 2 mode` => `1` |
| `modes` | All modes | `1 1 2 2 modes` => `[1, 2]` |
| `variance` | Population variance | `2 4 4 4 5 5 7 9 variance` => `4` |
| `sample-variance` | Sample variance (divides by n - 1) | `1 2 3 sample-variance` => `1` |
| `stddev` | Population standard deviation | `2 4 4 4 5 5 7 9 stddev` => `2` |
| `sample-stddev` | Sample standard deviation | `1 2 3 sample-stddev` => `1` |

### Hyperoperations

| Operator | Description | Example |
|----------|-------------|---------|
| `***` | Tetration | `2 3 ***` |
| `****` | Pentation | `2 3 ****` |

### Dynamic Operators

Prefix any number to an arithmetic operator. Semantics: `N op x` (N is left operand):

| Pattern | Description | Example |
|---------|-------------|---------|
| `N+` | N + x | `10 3+` => `13` |
| `N-` | N - x | `20 3-` => `-17` (3 - 20) |
| `N*` | N * x | `7 2*` => `14` |
| `N/` | N / x | `50 100/` => `2` (100 / 50) |
| `N%` | N % x | `17 5%` => `5` |
| `N**` | N ** x | `3 2**` => `8` (2 ** 3) |
| `Nlog` | Log base N of x | `100 10log` => `2` |

---

## CLI Reference

```
jth run <file>              # Compile and execute a .jth file
jth run -c '<code>'         # Run inline jth code
jth compile <file> [output] # Compile .jth to a self-contained .mjs bundle
jth compile --no-bundle <file> [output]
                            # Compile with bare @johnhenry/jth-* imports
jth compile -c '<code>'     # Compile inline code to stdout (unbundled)
jth repl                    # Start the interactive REPL
jth --version, -v           # Show version
jth --help, -h              # Show help (also printed by bare `jth`)
```

---

## Which package do I want?

| I want to... | Start with |
|---|---|
| Just run `.jth` files or use the REPL | [`jth-cli`](./packages/jth-cli) (`npm install -g @johnhenry/jth`) — everything else below is pulled in as a dependency |
| Embed jth evaluation in my own app | [`jth-repl`](./packages/jth-repl)'s `createEvaluator()` — unsandboxed by default, pass `{ sandbox }` for untrusted input |
| Evaluate untrusted jth source | [`jth-eval`](./packages/jth-eval) directly, or `jth-repl`'s `createEvaluator({ sandbox: ... })` — see [Security model](#security-model) before using either |
| Compile jth to JavaScript programmatically (no CLI) | [`jth-compiler`](./packages/jth-compiler) — lexer, parser, code generator |
| Add or call operators without the full language | [`jth-runtime`](./packages/jth-runtime) (the stack VM + `op()` helper) and [`jth-stdlib`](./packages/jth-stdlib) (the ~110 built-in operators) |
| Add HTML-generation operators to a program | [`jth-html`](./packages/jth-html) |
| Call an Ollama model from jth | [`jth-ai`](./packages/jth-ai) |
| Just need the shared TypeScript types | [`jth-types`](./packages/jth-types) — everything else depends on it |

## Project Structure

jth is organized as a monorepo with 9 packages, published under the
`@johnhenry` npm scope (each was previously published unscoped at `0.4.0`;
see each package's own README for its exact prior name):

| Package | Description |
|---------|-------------|
| **@johnhenry/jth-runtime** | Stack VM, `processN`, `op()` helper, operator registry |
| **@johnhenry/jth-compiler** | Lexer, parser, code generator, transform pipeline |
| **@johnhenry/jth-stdlib** | Standard library (~110 operators) |
| **@johnhenry/jth** | Command-line interface for running and compiling (binary: `jth`; directory: `packages/jth-cli`; previously `jth-lang`, itself renamed from `jth-cli`) |
| **@johnhenry/jth-repl** | Interactive REPL |
| **@johnhenry/jth-ai** | Ollama AI integration |
| **@johnhenry/jth-html** | HTML generation operators |
| **@johnhenry/jth-eval** | Evaluation utilities |
| **@johnhenry/jth-types** | Internal type definitions |

---

## Security model

jth compiles to JavaScript and can embed arbitrary inline JS (`((...))`)
directly in source — the default evaluation path is trusted-input by
design, with an explicit opt-in for untrusted input.

**What jth guarantees:**

- **The REPL, `jth run`, and `jth run -c` are unsandboxed by default, and
  this is documented, not implicit.** `createEvaluator()`'s default gives
  inline JS full access to `process`, the filesystem, and the network — the
  same access any Node script has. jth never silently narrows or widens
  that access between calls.
- **Sandboxed mode rejects inline JS and `::name` definitions at compile
  time, in every sandbox mode.** Passing `{ sandbox: true | "restricted" |
  string[] }` to `createEvaluator()` (from [`jth-repl`](packages/jth-repl))
  routes evaluation through [`jth-eval`](packages/jth-eval)'s `JthContext`
  instead of the raw compiler pipeline — inline JS and value-definitions
  that could shadow the runtime binding are rejected before any statement
  runs, not filtered at call time. A sandbox bypass here
  (`::name` compiling to an unconditional `globalThis` write) was found and
  fixed — see the CHANGELOG's `0.1.0` entry (#49).
- **`"restricted"` mode's operator allowlist is built by exclusion, not
  opt-in guessing.** It enumerates the full operator registry and removes
  only `RESTRICTED_OPS` (the ops that touch the world outside evaluation —
  `peek`/`peek-all`, and `get`/`drill`/`set`/`drillSet`, which can reach
  inherited host properties); a blocked call throws
  `JthRuntimeError` with `code: "OP_NOT_ALLOWED"`, an unknown one throws
  `code: "UNKNOWN_OPERATOR"`.
- **Each `createEvaluator()` instance gets its own isolated operator
  registry.** A `:name` definition in one evaluator is never visible to
  another evaluator in the same process, sandboxed or not.

**What is still yours:**

- **The sandbox is not an OS-level isolation boundary.** Evaluation still
  runs in-process with host JS semantics — no memory limits, and the
  `timeout` option (default 5000ms) is cooperative: it is checked between
  items and loop iterations, so one long-running operator is not interrupted
  (the run still rejects once it returns). Don't run sandboxed
  jth as your only defense against a hostile or resource-exhausting
  program.
- **The CLI is unsandboxed unless you pass `--sandbox`.** `jth run` and
  `jth repl` accept `--sandbox[=restricted|bare|op,op,...]` (see
  [Start the REPL](#start-the-repl)); without it, nothing is restricted.
  The same caveat applies: it is not an OS-level isolation boundary.
- **Dynamic pattern operators (`3+`, `2log`, `***`, …) are denied outright
  in restricted mode**, not partially allowed — they match open-ended name
  families that can't be enumerated into a safe allowlist. If your program
  needs one, sandboxing isn't the right fit; use the explicit `string[]`
  allowlist form instead and name exactly what you need.

## Releasing

Releases use [Changesets](https://github.com/changesets/changesets) and publish
from `main` -- see [PUBLISHING.md](PUBLISHING.md). In short: add a changeset
(`npm run changeset`) to PRs that change a package; merging the generated
"chore: version packages" PR publishes the new versions to npm.

## Development

```bash
# Install dependencies
npm install

# Build every package to dist/ (ESM + .d.ts, via tsup)
npm run build

# Run all tests (builds first — see note below)
npm test

# Fast unit-test iteration: package tests only (requires a previous build)
npm run test:unit

# Run tests in watch mode
npm run test:watch

# Run end-to-end tests against the built CLI
npm run test:e2e

# Run the slow pack + install smoke test (needs network)
npm run test:smoke

# Run every example program through the built CLI (see examples/README.md)
npm run examples

# Typecheck (requires a previous build: cross-package types resolve
# through each package's dist/*.d.ts)
npm run typecheck
```

### Contributing notes: build vs. dev resolution

Every publishable package points its `main`/`types`/`exports` at `dist/`
(built by `tsup` from `src/`, config in each package's `tsup.config.ts` +
`tsconfig.build.json`). Cross-package imports (`@johnhenry/jth-runtime`,
`@johnhenry/jth-types/ast`, …) therefore resolve to **built output** — in
tests, in `tsc -b`, and at runtime. To keep that coherent:

- `npm test` **always builds first**, so tests and the spawned CLI binary
  (`packages/jth-cli/dist/bin/jth.js`) exercise fresh output.
- After editing source, re-run `npm run build` (or use `npm test`) before
  `npm run test:unit` / `npm run typecheck`, or you'll see stale code.
- Relative imports within a package (`../src/foo.ts`) still resolve to
  source under vitest/tsx, so pure unit tests iterate without a rebuild.
- The CLI is published as **@johnhenry/jth** (binary `jth`; previously
  `jth-lang`, itself renamed from `jth-cli`), built as plain node JS —
  `tsx` is a dev-only dependency. `jth compile` emits a self-contained
  bundle by default (`--no-bundle` for the bare form), and `jth run`
  executes a bundled temp module with plain node.
- A slow smoke test (`test/smoke/pack-install.test.ts`) npm-packs
  @johnhenry/jth + deps, installs them in a temp dir outside the repo, and
  runs the installed binary.
