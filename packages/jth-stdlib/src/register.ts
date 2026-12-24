import { registry, annotate } from "@johnhenry/jth-runtime";
import { OP_DOCS } from "./op-docs.ts";
import type { Stack } from "@johnhenry/jth-runtime";
import { JthRuntimeError } from "@johnhenry/jth-types";
// Import from all modules and register
import * as stackOps from "./stack-ops.ts";
import * as arithmetic from "./arithmetic.ts";
import * as comparison from "./comparison.ts";
import * as logic from "./logic.ts";
import * as controlFlow from "./control-flow.ts";
import * as errorHandling from "./error-handling.ts";
import * as stringOps from "./string-ops.ts";
import * as typeOps from "./type-ops.ts";
import * as serialization from "./serialization.ts";
import * as arrayOps from "./array-ops.ts";
import * as dictOps from "./dict-ops.ts";
import * as combinators from "./combinators.ts";
import * as asyncOps from "./async-ops.ts";
import * as metaOps from "./meta-ops.ts";
import * as iteratorOps from "./iterator-ops.ts";
import * as sequences from "./sequences.ts";
import * as stats from "./statistics.ts";
import { registerDynamicOps } from "./dynamic-ops.ts";
import { registerHyperops } from "./hyperoperations.ts";

/**
 * Names of the static operators registered by jth-stdlib itself (as opposed
 * to other packages that also write to the global registry, e.g. jth-html).
 * jth-eval's "restricted" sandbox builds its allowlist from this set, so
 * only vetted, pure stdlib ops are ever admitted.
 */
const stdlibNames = new Set<string>();

export function stdlibOpNames(): string[] {
  return [...stdlibNames];
}

function set(name: string, fn: Parameters<typeof registry.set>[1]): void {
  stdlibNames.add(name);
  const doc = OP_DOCS[name];
  registry.set(name, fn, doc ? { description: doc[0], arity: doc[1] } : undefined);
}

/**
 * Adapt a configured-operator factory to the codegen calling convention:
 * `name(arg)` pushes `arg` onto the stack and then invokes the registered
 * operator, which pops its configuration and applies the factory.
 */
function configured<T = number>(factory: (config: T) => (stack: Stack) => void | Promise<void>) {
  return (stack: Stack): void | Promise<void> => factory(stack.pop() as T)(stack);
}

/**
 * Adapt a factory that takes several config arguments. The compiled program
 * passes how many were written, because nothing on the stack tells them apart
 * from the operator's own operands. So, unlike `configured()` operators, these
 * have no form without parentheses.
 */
function configuredN(
  usage: string,
  min: number,
  max: number,
  factory: (...config: any[]) => (stack: Stack) => void | Promise<void>
) {
  const name = usage.slice(0, usage.indexOf("("));
  const fail = (problem: string) =>
    new JthRuntimeError(`${name}: ${problem}; write ${usage}`, undefined, undefined, "CONFIG_ARGS");
  return (stack: Stack, configCount?: number): void | Promise<void> => {
    if (configCount === undefined) throw fail("needs its arguments in parentheses");
    const config = stack.popN(configCount);
    if (configCount < min || configCount > max) {
      const expected = max === Infinity ? `at least ${min}` : min === max ? `${min}` : `${min} to ${max}`;
      throw fail(`expected ${expected} argument(s) in parentheses, got ${configCount}`);
    }
    return factory(...config)(stack);
  };
}

/**
 * `cycle(n)` / `recycle(n)` from source. A full turn changes nothing, so only
 * the remainder is applied: the exported factories loop `n` times, which would
 * let one operator call block for as long as the program likes. An empty stack
 * has nothing to rotate and stays empty.
 */
function rotation(factory: (n: number) => (stack: Stack) => void) {
  return configured((n: number) => (stack: Stack): void => {
    if (!stack.isEmpty()) factory(Math.ceil(Number(n)) % stack.length)(stack);
  });
}

export function registerAll() {
  // Stack ops
  set("noop", stackOps.noop);
  set("\u2205", stackOps.noop);
  set("clear", stackOps.clear);
  set("...", stackOps.spread);
  set("spread", stackOps.spread);
  set("drop", stackOps.drop);
  // Configured ops: written `name(n)` in source (config arg is popped from the stack)
  set("keepN", configured(stackOps.keepN));
  set("retrieve", configured(stackOps.retrieve));
  set("dig", configured(stackOps.dig));
  set("bury", configured(stackOps.bury));
  set("cycle", rotation(stackOps.cycle));
  set("recycle", rotation(stackOps.recycle));
  set("keepHalf", stackOps.keepHalf);
  set("dropHalf", stackOps.dropHalf);
  set("hold", configuredN("hold(value)", 1, 1, stackOps.hold));
  set("seed", configuredN("seed(value ...)", 1, Infinity, stackOps.seed));
  set("dupe", stackOps.dupe);
  set("dup", stackOps.dup);
  set("copy", stackOps.copy);
  set("swap", stackOps.swap);
  set("reverse", stackOps.reverse);
  set("count", stackOps.count);
  set("depth", stackOps.depth);
  set("collect", stackOps.collect);
  set("peek", stackOps.peek);
  set("peek-all", stackOps.peekAll);
  set("apply", stackOps.apply);
  set("exec", stackOps.exec);
  set("over", stackOps.over);
  set("rot", stackOps.rot);

  // Arithmetic
  set("+", arithmetic.plus);
  set("-", arithmetic.minus);
  set("*", arithmetic.times);
  set("\u22C5", arithmetic.times);
  set("/", arithmetic.divide);
  set("\u00F7", arithmetic.divide);
  set("**", arithmetic.exp);
  set("%", arithmetic.mod);
  set("%%", arithmetic.modulus);
  set("++", arithmetic.inc);
  set("--", arithmetic.dec);
  set("\u03A3", arithmetic.sum);
  set("\u03A0", arithmetic.product);
  set("abs", arithmetic.abs);
  set("|\uD835\uDC65|", arithmetic.abs);
  set("\u221A", arithmetic.sqrt);
  set("sqrt", arithmetic.sqrt);
  set("floor", arithmetic.floor);
  set("ceil", arithmetic.ceil);
  set("round", arithmetic.round);
  set("trunc", arithmetic.trunc);
  set("log", arithmetic.log);
  set("min", arithmetic.min);
  set("max", arithmetic.max);
  // Word-form aliases
  set("plus", arithmetic.plus);
  set("minus", arithmetic.minus);
  set("mul", arithmetic.mul);
  set("div", arithmetic.div);
  set("mod", arithmetic.mod);
  set("pow", arithmetic.pow);

  // Comparison
  set("=", comparison.equal);
  set("==", comparison.coercedEqual);
  set("<", comparison.lt);
  set("<=", comparison.lte);
  set(">", comparison.gt);
  set(">=", comparison.gte);
  set("<=>", comparison.spaceship);
  // Predicate-style comparison aliases
  set("eq?", comparison.equal);
  set("ne?", comparison.notEqual);
  set("!=", comparison.notEqual);
  set("lt?", comparison.lt);
  set("le?", comparison.lte);
  set("gt?", comparison.gt);
  set("ge?", comparison.gte);

  // Logic
  set("&&", logic.and);
  set("||", logic.or);
  set("xor", logic.xor);
  set("nand", logic.nand);
  set("nor", logic.nor);
  set("~~", logic.not);
  set("not", logic.not);

  // Control flow
  set("if", controlFlow.ifOp);
  set("elseif", controlFlow.elseifOp);
  set("else", controlFlow.elseOp);
  set("when", controlFlow.when);
  set("drop-when", controlFlow.dropWhen);
  set("keep-if", controlFlow.keepIf);
  set("drop-if", controlFlow.dropIf);
  set("times", controlFlow.timesOp);
  set("while", controlFlow.whileOp);
  set("until", controlFlow.untilOp);
  set("break", controlFlow.breakOp);

  // Error handling
  set("try", errorHandling.tryOp);
  set("throw", errorHandling.throwOp);
  set("error?", errorHandling.isError);

  // String ops
  set("len", stringOps.len);
  set("upper", stringOps.upper);
  set("lower", stringOps.lower);
  set("trim", stringOps.trim);
  set("strcat", stringOps.strcat);
  set("strseq", stringOps.strseq);
  set("startsWith", stringOps.startsWith);
  set("endsWith", stringOps.endsWith);
  set("indexOf", stringOps.indexOf);
  // Predicate-style string aliases
  set("starts?", stringOps.startsWith);
  set("ends?", stringOps.endsWith);
  set("index-of", stringOps.indexOf);
  set("split", configured(stringOps.split));
  set("join", configured(stringOps.join));
  set("replace", configuredN("replace(search replacement)", 2, 2, stringOps.replace));
  set("slice", configuredN("slice(start end?)", 1, 2, stringOps.slice));
  set("substring", configuredN("substring(start end?)", 1, 2, stringOps.substring));

  // Type ops
  set("typeof", typeOps.typeOf);
  set("number?", typeOps.isNumber);
  set("string?", typeOps.isString);
  set("array?", typeOps.isArray);
  set("nil?", typeOps.isNil);
  set("function?", typeOps.isFunction);
  set("empty?", typeOps.isEmpty);
  set("contains?", typeOps.contains);

  // Serialization (canonical: into-X = serialize, from-X = parse/decode)
  set("into-json", serialization.intoJson);
  set("from-json", serialization.fromJson);
  set("into-lines", serialization.intoLines);
  set("from-lines", serialization.fromLines);
  // Backward-compatible aliases
  set("to-json", serialization.toJson);
  set("to-lines", serialization.toLines);

  // Array ops
  set("push", arrayOps.push);
  set("pop", arrayOps.pop);
  set("shift", arrayOps.shift);
  set("unshift", arrayOps.unshift);
  set("suppose", arrayOps.suppose);
  set("flatten", arrayOps.flatten);
  set("map", arrayOps.mapOp);
  set("filter", arrayOps.filterOp);
  set("reduce", arrayOps.reduceOp);
  set("fold", arrayOps.foldOp);
  set("bend", arrayOps.bendOp);

  // Dict ops
  set("keys", dictOps.keys);
  set("values", dictOps.values);
  set("entries", dictOps.entries);
  set("merge", dictOps.merge);
  set("record", dictOps.record);
  // jth-eval keeps `get`, `set`, `drill` and `drillSet` out of its "restricted"
  // sandbox; see RESTRICTED_OPS there.
  set("get", configured(dictOps.get));
  set("set", configuredN("set(key value)", 2, 2, dictOps.set));
  set("drill", configuredN("drill(key ...)", 1, Infinity, dictOps.drill));
  set("drillSet", configuredN("drillSet(key ... value)", 2, Infinity, dictOps.drillSet));
  const hasKey = configured(dictOps.hasKey);
  set("hasKey", hasKey);
  set("has-key", hasKey);

  // Combinators
  set("each", combinators.each);
  set("fanout", combinators.fanout);
  set("zip", combinators.zip);
  set("compose", combinators.compose);

  // Async ops
  set("_", asyncOps.wait);
  set("__", asyncOps.waitAll);

  // Meta ops
  set("$", metaOps.execute as any);
  set("$$", metaOps.executeSpread as any);
  set(
    "<<-",
    annotate(
      () => {},
      { rewind: -1 }
    ) as any
  );
  set(
    "->>",
    annotate(
      () => {},
      { skip: -1 }
    ) as any
  );

  // Iterator ops
  set("next", iteratorOps.next);
  set("iter", iteratorOps.iter);
  set("..", iteratorOps.exhaustIterator);
  set("drain", configured(iteratorOps.drain));
  set("take", configured(iteratorOps.take));
  set("lazy-map", iteratorOps.lazyMap);
  set("lazy-filter", iteratorOps.lazyFilter);

  // Sequences
  set("fibonacci", sequences.fibonacci);

  // Statistics
  set("x\u0304", stats.mean);
  set("mean", stats.mean);
  set("median", stats.median);
  set("mode", stats.mode);
  set("modes", stats.modes);
  set("variance", stats.populationVariance);
  set("sample-variance", stats.sampleVariance);
  set("stddev", stats.populationStdDev);
  set("sample-stddev", stats.sampleStdDev);

  // Dynamic ops
  registerDynamicOps();
  registerHyperops();
}
