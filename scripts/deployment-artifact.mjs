import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/apps/web/package.json");
const { createPublicClient, http, keccak256 } = require("viem");
const id = Number(process.argv[2]);
if (![11155111, 84532].includes(id)) throw Error("Testnet chain ID required");
const rpcUrl = process.env.ASSURANCE_RPC_URL;
if (!rpcUrl) throw Error("ASSURANCE_RPC_URL required");
const rpc = createPublicClient({ transport: http(rpcUrl) });
if ((await rpc.getChainId()) !== id) throw Error("RPC chain mismatch");
const data = JSON.parse(
  fs.readFileSync(
    `broadcast/DeployTestnet.s.sol/${id}/run-latest.json`,
    "utf8",
  ),
);
const factory = data.transactions.find(
  (t) => t.contractName === "AssurancePoolFactory",
);
const token = data.transactions.find((t) => t.contractName === "MockUSDC");
if (!factory || !token) throw Error("Deployment transactions missing");
const receipt = await rpc.getTransactionReceipt({ hash: factory.hash });
if (receipt.status !== "success" || !receipt.contractAddress)
  throw Error("Deployment not confirmed");
const bytecode = await rpc.getCode({ address: receipt.contractAddress });
const info = {
  chainId: id,
  factory: receipt.contractAddress,
  mockUSDC: token.contractAddress,
  transactionHash: factory.hash,
  block: Number(receipt.blockNumber),
  compiler: "0.8.39",
  bytecodeHash: keccak256(bytecode),
  abiVersion: "1",
};
const folder = id === 11155111 ? "sepolia" : "base-sepolia";
fs.writeFileSync(
  `deployments/${folder}/${id}.json`,
  JSON.stringify(info, null, 2) + "\n",
);
const config = JSON.parse(
  fs.readFileSync("apps/web/lib/deployments.json", "utf8"),
);
config[id] = info;
fs.writeFileSync(
  "apps/web/lib/deployments.json",
  JSON.stringify(config, null, 2) + "\n",
);
console.log(info);
