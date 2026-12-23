const { emit, captureOutput } = await import("@johnhenry/jth-runtime");

const captured = [];
let printed = false;
const log = console.log;
captureOutput((line) => captured.push(line), () => emit("inside"));
console.log = () => { printed = true; };
captureOutput((line) => captured.push(line), () => {});
const afterScope = printed;
emit("outside");
console.log = log;
console.log(JSON.stringify({ captured, printed: afterScope || !printed }));
