import { parseUnits, type Address } from "viem";
import deployments from "./deployments.json";
import { amount, zero, type Pool } from "./protocol";

type Asset = { address: Address; symbol: string; decimals: number };
type Deployment = { mockUSDC?: Address; assets?: Asset[] };

export function assetsFor(chainId: number): Asset[] {
  const deployment = (deployments as Record<string, Deployment>)[
    String(chainId)
  ];
  const assets: Asset[] = [{ address: zero, symbol: "ETH", decimals: 18 }];
  if (deployment?.mockUSDC)
    assets.push({ address: deployment.mockUSDC, symbol: "mUSDC", decimals: 6 });
  for (const asset of deployment?.assets ?? []) {
    if (
      /^0x[0-9a-fA-F]{40}$/.test(asset.address) &&
      Number.isInteger(asset.decimals) &&
      asset.decimals >= 0 &&
      asset.decimals <= 36 &&
      asset.symbol &&
      !assets.some(
        (a) => a.address.toLowerCase() === asset.address.toLowerCase(),
      )
    ) {
      assets.push(asset);
    }
  }
  return assets;
}

export function assetFor(chainId: number, address: Address): Asset | undefined {
  return assetsFor(chainId).find(
    (a) => a.address.toLowerCase() === address.toLowerCase(),
  );
}

export function poolSymbol(pool: Pool) {
  return assetFor(pool.chainId, pool.asset)?.symbol ?? "Unlisted asset";
}

export function poolDecimals(pool: Pool) {
  const asset = assetFor(pool.chainId, pool.asset);
  if (!asset) throw Error("Asset is not listed for this network.");
  return asset.decimals;
}

export function poolAmount(value: bigint, pool: Pool) {
  return amount(value, pool.asset, poolDecimals(pool));
}

export function parseAssetUnits(value: string, decimals: number): bigint {
  if (
    !/^\d+(?:\.\d+)?$/.test(value) ||
    (value.split(".")[1]?.length ?? 0) > decimals
  )
    throw Error(
      "Enter a valid amount with at most " + decimals + " decimal places.",
    );
  return parseUnits(value, decimals);
}
