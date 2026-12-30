import { expect, test, type Page } from "@playwright/test";
import type { Address } from "viem";
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  parseAbi,
} from "viem";
import network from "../../../packages/chain-config/src/local-network.json";
import { factoryAbi, poolAbi } from "../../../packages/protocol-sdk/src";
import deployments from "../lib/deployments.json";

async function injectWallet(page: Page, rpcUrl: string) {
  await page.addInitScript(
    ({ rpcUrl }) => {
      let id = 0;
      const provider = {
        on: () => {},
        removeListener: () => {},
        request: async ({
          method,
          params = [],
        }: {
          method: string;
          params?: unknown[];
        }) => {
          const response = await fetch(rpcUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              jsonrpc: "2.0",
              id: ++id,
              method:
                method === "eth_requestAccounts" ? "eth_accounts" : method,
              params,
            }),
          });
          const body = await response.json();
          if (body.error) throw Error(body.error.message);
          return body.result;
        },
      };
      Object.defineProperty(window, "ethereum", { value: provider });
    },
    { rpcUrl },
  );
}
test("create, fund, release and refund using the local chain", async ({
  page,
}) => {
  const rpcUrl = network.rpcUrl;
  const chain = defineChain({
    id: 31337,
    name: "Local Anvil",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [rpcUrl] } },
  });
  const rpc = createPublicClient({ chain, transport: http(rpcUrl) });
  expect(await rpc.getChainId()).toBe(31337);
  const factory = (deployments as Record<string, { factory: Address }>)["31337"]
    .factory;
  const accounts = (await rpc.request({
    method: "eth_accounts" as never,
  })) as unknown as Address[];
  await injectWallet(page, rpcUrl);
  await page.goto("/create");
  await page.getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("button", { name: "Browser wallet" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  async function create(name: string) {
    await page.getByLabel("Project title").fill(name);
    await page
      .getByLabel("Description", { exact: true })
      .fill("A local end-to-end test project.");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Target amount").fill("1");
    const date = new Date(Date.now() + 3600000);
    await page
      .getByLabel("Deadline")
      .fill(
        new Date(date.getTime() - date.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16),
      );
    await page.getByLabel("Beneficiary address").fill(accounts[1]);
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Deploy pool" }).click();
    await expect(page.getByRole("status")).toContainText(
      "Transaction confirmed",
    );
    const count = await rpc.readContract({
      address: factory,
      abi: factoryAbi,
      functionName: "poolCount",
    });
    const [pool] = await rpc.readContract({
      address: factory,
      abi: factoryAbi,
      functionName: "getPools",
      args: [count - 1n, 1n],
    });
    return pool;
  }
  const first = await create("Lifecycle funding test");
  await page.goto("/pools/" + first);
  await page.getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("button", { name: "Browser wallet" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Contribution amount").fill("1");
  await expect(page.getByLabel("Contribution amount")).toHaveValue("1");
  await page.getByRole("button", { name: "Contribute", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Transaction confirmed");
  await page.getByRole("button", { name: "Release to beneficiary" }).click();
  await expect
    .poll(async () =>
      Number(
        (
          await rpc.readContract({
            address: first,
            abi: poolAbi,
            functionName: "getPoolSummary",
          })
        ).state,
      ),
    )
    .toBe(3);
  await page.goto("/create");
  await page.getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("button", { name: "Browser wallet" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const second = await create("Lifecycle refund test");
  await page.goto("/pools/" + second);
  await page.getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("button", { name: "Browser wallet" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Contribution amount").fill("0.25");
  await page.getByRole("button", { name: "Contribute", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Transaction confirmed");
  await rpc.request({
    method: "evm_increaseTime" as never,
    params: [7200] as never,
  });
  await rpc.request({ method: "evm_mine" as never, params: [] as never });
  await page.reload();
  await page.getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("button", { name: "Browser wallet" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Claim refund" }).click();
  await expect
    .poll(async () =>
      String(
        (
          await rpc.readContract({
            address: second,
            abi: poolAbi,
            functionName: "getPoolSummary",
          })
        ).refunded,
      ),
    )
    .toBe("250000000000000000");
});

test("approve and settle a six-decimal test token", async ({ page }) => {
  const rpcUrl = network.rpcUrl;
  const chain = defineChain({
    id: 31337,
    name: "Local Anvil",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [rpcUrl] } },
  });
  const rpc = createPublicClient({ chain, transport: http(rpcUrl) });
  expect(await rpc.getChainId()).toBe(31337);
  const accounts = (await rpc.request({
    method: "eth_accounts" as never,
  })) as unknown as Address[];
  const { factory, mockUSDC } = (
    deployments as Record<string, { factory: Address; mockUSDC: Address }>
  )["31337"];
  const tokenAbi = parseAbi([
    "function mint(address,uint256)",
    "function balanceOf(address) view returns (uint256)",
  ]);
  const wallet = createWalletClient({
    chain,
    account: accounts[0],
    transport: http(rpcUrl),
  });
  const mint = await wallet.writeContract({
    address: mockUSDC,
    abi: tokenAbi,
    functionName: "mint",
    args: [accounts[0], 2000000n],
  });
  await rpc.waitForTransactionReceipt({ hash: mint });
  await injectWallet(page, rpcUrl);
  await page.goto("/create");
  await page.getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("button", { name: "Browser wallet" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Project title").fill("Token lifecycle test");
  await page
    .getByLabel("Description", { exact: true })
    .fill("A test-only token agreement.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page
    .getByLabel("Funding asset")
    .selectOption({ label: "mUSDC · test only" });
  await page.getByLabel("Target amount").fill("1.25");
  const head = await rpc.getBlock();
  const date = new Date(
    Math.max(Date.now(), Number(head.timestamp) * 1000) + 3600000,
  );
  await page
    .getByLabel("Deadline")
    .fill(
      new Date(date.getTime() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16),
    );
  await page.getByLabel("Beneficiary address").fill(accounts[1]);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Deploy pool" }).click();
  await expect(page.getByRole("status")).toContainText("Transaction confirmed");
  const count = await rpc.readContract({
    address: factory,
    abi: factoryAbi,
    functionName: "poolCount",
  });
  const [pool] = await rpc.readContract({
    address: factory,
    abi: factoryAbi,
    functionName: "getPools",
    args: [count - 1n, 1n],
  });
  await page.goto("/pools/" + pool);
  await page.getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("button", { name: "Browser wallet" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Contribution amount").fill("1.25");
  await page.getByRole("button", { name: "Approve exact amount" }).click();
  await expect(page.getByRole("status")).toContainText("Transaction confirmed");
  await expect(page.getByLabel("Contribution amount")).toHaveValue("1.25");
  await page.getByRole("button", { name: "Contribute", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Release to beneficiary" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Release to beneficiary" }).click();
  await expect
    .poll(async () =>
      String(
        await rpc.readContract({
          address: mockUSDC,
          abi: tokenAbi,
          functionName: "balanceOf",
          args: [accounts[1]],
        }),
      ),
    )
    .toBe("1250000");
});
