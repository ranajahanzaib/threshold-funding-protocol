import fs from "node:fs";
import { createRequire } from "node:module";
import solc from "solc";
const require = createRequire(
  new URL("../apps/web/package.json", import.meta.url),
);
const {
  createPublicClient,
  createWalletClient,
  http,
  defineChain,
  keccak256,
  toBytes,
  decodeEventLog,
} = require("viem");
const rpcUrl = JSON.parse(
  fs.readFileSync("packages/chain-config/src/local-network.json", "utf8"),
).rpcUrl;
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(rpcUrl))
  throw Error("Loopback RPC required");
const chain = defineChain({
  id: 31337,
  name: "Local Anvil",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [rpcUrl] } },
});
const rpc = createPublicClient({ chain, transport: http(rpcUrl) });
if ((await rpc.getChainId()) !== 31337) throw Error("Local chain required");
await rpc.request({ method: "anvil_nodeInfo", params: [] });
if ((await rpc.getBlockNumber()) !== 0n)
  throw Error("Seed requires a fresh Anvil instance");
const addresses = await rpc.request({ method: "eth_accounts", params: [] });
const accounts = addresses.map((address) => ({ address }));
const wallets = accounts
  .slice(0, 2)
  .map(({ address }) =>
    createWalletClient({ account: address, chain, transport: http(rpcUrl) }),
  );
const sources = Object.fromEntries(
  fs
    .readdirSync("contracts/src")
    .filter((f) => f.endsWith(".sol"))
    .map((f) => [
      "contracts/src/" + f,
      { content: fs.readFileSync("contracts/src/" + f, "utf8") },
    ]),
);
const output = JSON.parse(
  solc.compile(
    JSON.stringify({
      language: "Solidity",
      sources,
      settings: {
        optimizer: { enabled: true, runs: 200 },
        outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
      },
    }),
    {
      import: (p) => {
        try {
          return { contents: fs.readFileSync("node_modules/" + p, "utf8") };
        } catch {
          return { error: "Missing " + p };
        }
      },
    },
  ),
);
for (const e of output.errors ?? [])
  if (e.severity === "error") throw Error(e.formattedMessage);
const artifact = (n) => {
  const a = output.contracts["contracts/src/" + n + ".sol"][n];
  return { abi: a.abi, bytecode: "0x" + a.evm.bytecode.object };
};
async function deploy(n, args = []) {
  const a = artifact(n);
  const hash = await wallets[0].deployContract({ ...a, args });
  const r = await rpc.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw Error("Deployment failed");
  return r;
}
async function write(i, address, abi, functionName, args = [], value = 0n) {
  const hash = await wallets[i].writeContract({
    address,
    abi,
    functionName,
    args,
    value,
  });
  const r = await rpc.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw Error(functionName + " failed");
  return r;
}
const token = await deploy("MockUSDC");
const factory = await deploy("AssurancePoolFactory", [[token.contractAddress]]);
const block = await rpc.getBlock();
const f = artifact("AssurancePoolFactory"),
  p = artifact("AssurancePool");
const names = [
  [
    "Open-source accessibility toolkit",
    "Open tools for accessible digital services.",
    "Technology",
  ],
  [
    "Community solar installation",
    "Solar power for a shared neighborhood center.",
    "Energy",
  ],
  [
    "Urban tree restoration",
    "Restoring native tree canopy along city streets.",
    "Environment",
  ],
  [
    "Public library digitization",
    "Preserving local archives for public access.",
    "Education",
  ],
  [
    "Clean-water monitoring network",
    "Community-operated water quality sensors.",
    "Environment",
  ],
  [
    "Open scientific dataset",
    "A reusable public dataset for research.",
    "Science",
  ],
  [
    "Community bicycle repair workshop",
    "Shared tools and repair education.",
    "Infrastructure",
  ],
  [
    "Accessible pedestrian infrastructure",
    "Safer crossings and accessible sidewalks.",
    "Infrastructure",
  ],
];
let refundPool;
for (let i = 0; i < names.length; i++) {
  const [name, description, category] = names[i];
  const proposals = [
    [
      "Publish accessible interface components and testing guidance.",
      "Component development, accessibility testing, documentation",
      "Release components, publish guides",
    ],
    [
      "Install a shared solar system at the neighborhood center.",
      "Panels, installation, inspections",
      "Complete site survey, commission system",
    ],
    [
      "Restore native tree cover along public streets.",
      "Trees, planting, maintenance",
      "Survey sites, plant trees, monitor survival",
    ],
    [
      "Digitize public library collections for online access.",
      "Scanning, cataloging, accessibility review",
      "Catalog materials, digitize collections, publish archive",
    ],
    [
      "Deploy community-managed water quality sensors.",
      "Sensors, installation, calibration",
      "Install sensors, publish monitoring data",
    ],
    [
      "Publish a documented dataset for public research.",
      "Data preparation, review, documentation",
      "Validate data, publish dataset",
    ],
    [
      "Equip a shared bicycle repair workshop.",
      "Tools, workshop materials, training",
      "Equip workshop, host repair sessions",
    ],
    [
      "Improve access to neighborhood pedestrian crossings.",
      "Site surveys, design, construction",
      "Review crossings, publish designs",
    ],
  ];
  const [proposal, budget, milestones] = proposals[i];
  const json = JSON.stringify({
    name,
    description,
    category,
    proposal,
    budget,
    milestones,
    deliverables: proposal,
    fictional: true,
  });
  const deadline =
    block.timestamp + BigInt(i === 5 || i === 6 ? 20 : 86400 * (i + 1));
  const r = await write(0, factory.contractAddress, f.abi, "createPool", [
    {
      beneficiary: accounts[1].address,
      asset: "0x0000000000000000000000000000000000000000",
      target: 10n ** 18n,
      deadline,
      metadataURI:
        "data:application/json;base64," + Buffer.from(json).toString("base64"),
      metadataHash: keccak256(toBytes(json)),
    },
  ]);
  const event = decodeEventLog({
    abi: f.abi,
    data: r.logs[0].data,
    topics: r.logs[0].topics,
  });
  const address = event.args.pool;
  if (i === 0)
    await write(0, address, p.abi, "contribute", [10n ** 18n], 10n ** 18n);
  if (i === 0) await write(1, address, p.abi, "release");
  if (i === 1)
    await write(0, address, p.abi, "contribute", [10n ** 18n], 10n ** 18n);
  if (i === 5) refundPool = address;
  if (i > 1)
    await write(
      0,
      address,
      p.abi,
      "contribute",
      [BigInt(i) * 10n ** 17n],
      BigInt(i) * 10n ** 17n,
    );
}
await rpc.request({ method: "evm_increaseTime", params: [30] });
await rpc.request({ method: "evm_mine", params: [] });
await write(0, refundPool, p.abi, "claimRefund");
const runtime = await rpc.getCode({ address: factory.contractAddress });
const info = {
  chainId: 31337,
  factory: factory.contractAddress,
  mockUSDC: token.contractAddress,
  transactionHash: factory.transactionHash,
  block: Number(factory.blockNumber),
  compiler: "0.8.39",
  bytecodeHash: keccak256(runtime),
  creationBytecodeHash: keccak256(artifact("AssurancePoolFactory").bytecode),
  abiVersion: "1",
};
fs.writeFileSync(
  "deployments/local/31337.json",
  JSON.stringify(info, null, 2) + "\n",
);
fs.writeFileSync(
  "apps/web/lib/deployments.json",
  JSON.stringify({ 31337: info }, null, 2) + "\n",
);
console.log(info);
