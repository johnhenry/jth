import { registry } from "@johnhenry/jth-runtime";
import { run } from "@johnhenry/jth-compiler";
import { evalJth } from "@johnhenry/jth-eval";
import "@johnhenry/jth-types";
import "@johnhenry/jth-stdlib";
import "@johnhenry/jth-html";
import "@johnhenry/jth-ai";

registry.set("tick", async (stack) => {
  const ms = stack.pop();
  await new Promise((done) => setTimeout(done, ms));
});

const leaked = [];
const log = console.log;
console.log = (...args) => leaked.push(args.join(" "));
const program = (name, ms) =>
  `"${name}1" peek; ${ms} tick; ` +
  `#[ ${ms} tick "${name}2" peek ] h-div; ` +
  `#[ ${ms} tick "${name}3" peek ] "p" h-tag; ` +
  `#[ ${ms} tick "${name}4" peek ] h-frag; "${name}5" peek;`;
const runs = await Promise.all([
  run(program("a", 9), { captureLog: true }),
  run(program("b", 4), { captureLog: true }),
]);
console.log = log;

console.log(
  JSON.stringify({
    outputs: runs.map((r) => r.output.split("\n")),
    leaked,
    evaluated: (await evalJth("3 4 +;")).value,
  })
);
