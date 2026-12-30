import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/apps/web/package.json");
const { parseAbi, toFunctionSignature, toEventSelector } = require("viem");
const source = fs.readFileSync("packages/contract-abis/src/index.ts", "utf8");
const signature = (x) =>
  x.type === "event"
    ? toEventSelector(x)
    : x.type === "function"
      ? toFunctionSignature(x)
      : x.type;
const shape = (x) => ({ type: x.type, components: x.components?.map(shape) });
for (const [name, contract] of [
  ["factoryAbi", "AssurancePoolFactory"],
  ["poolAbi", "AssurancePool"],
  ["tokenAbi", "MockUSDC"],
]) {
  const section = source
    .replaceAll(" = ", "=")
    .split("const " + name + "=parseAbi([")[1]
    ?.split("])")[0];
  if (!section) throw Error("Missing ABI " + name);
  const strings = [...section.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const sdk = parseAbi(strings);
  const compiled = JSON.parse(
    fs.readFileSync(`contracts/out/${contract}.sol/${contract}.json`, "utf8"),
  ).abi;
  for (const item of sdk) {
    const found = compiled.find(
      (x) => x.type === item.type && signature(x) === signature(item),
    );
    if (!found) throw Error(`Missing ${contract}: ${signature(item)}`);
    if (
      item.type === "function" &&
      JSON.stringify(item.outputs.map(shape)) !==
        JSON.stringify(found.outputs.map(shape))
    )
      throw Error("Output mismatch " + item.name);
    if (
      item.type === "event" &&
      item.inputs.some(
        (x, i) => Boolean(x.indexed) !== Boolean(found.inputs[i].indexed),
      )
    )
      throw Error("Event index mismatch " + item.name);
  }
  console.log(name + " verified");
}
