import type { EIP1193Provider } from "viem";
import { createConfig, http, injected } from "wagmi";
import { connect, disconnect } from "wagmi/actions";
import { base, local, sepolia } from "../../../packages/protocol-sdk/src";

const config = createConfig({
  chains: [local, sepolia, base],
  connectors: [injected()],
  transports: {
    [local.id]: http(local.rpcUrls.default.http[0]),
    [sepolia.id]: http(sepolia.rpcUrls.default.http[0]),
    [base.id]: http(base.rpcUrls.default.http[0]),
  },
  storage: null,
  ssr: true,
  multiInjectedProviderDiscovery: false,
});

export async function connectInjected() {
  const connector = config.connectors[0];
  const result = await connect(config, { connector });
  const provider = await connector.getProvider();
  if (
    !provider ||
    typeof (provider as EIP1193Provider).request !== "function"
  ) {
    throw new Error("The wallet did not provide an RPC connection.");
  }
  return { provider: provider as EIP1193Provider, ...result };
}

export async function disconnectInjected() {
  await disconnect(config);
}
