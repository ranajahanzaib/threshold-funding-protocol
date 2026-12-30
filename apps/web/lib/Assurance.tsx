"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import * as Dialog from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Boxes,
  ChevronDown,
  Compass,
  Grid2X2,
  Layers3,
  Menu,
  Network,
  PanelLeftClose,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  createWalletClient,
  custom,
  decodeEventLog,
  encodeFunctionData,
  keccak256,
  toBytes,
  type Address,
  type Chain,
  type EIP1193Provider,
  type TransactionReceipt,
} from "viem";
import { z } from "zod";
import { Status } from "../components/Status";
import { Button } from "../components/ui/button";
import {
  assetFor,
  assetsFor,
  parseAssetUnits,
  poolAmount,
  poolDecimals,
  poolSymbol,
} from "./assets";
import deployments from "./deployments.json";
import {
  amount,
  chains,
  client,
  factoryAbi,
  loadActivity,
  loadPools,
  poolAbi,
  short,
  states,
  tokenAbi,
  zero,
  type ActivityRecord,
  type Pool,
} from "./protocol";
const EMPTY_POOLS: Pool[] = [];
const currentTimestamp = () => BigInt(Math.floor(Date.now() / 1000));
const nav = [
  ["Overview", "/", Grid2X2],
  ["Explore pools", "/pools", Compass],
  ["My contributions", "/contributions", ArrowDownLeft],
  ["My pools", "/my-pools", Layers3],
  ["Analytics", "/analytics", BarChart3],
  ["Activity", "/activity", Activity],
] as const;
const resources = [
  ["Documentation", "/docs", BookOpen],
  ["Contract explorer", "/contracts", Boxes],
  ["Security status", "/security", ShieldCheck],
  ["Settings", "/settings", Settings],
] as const;
const factoryFor = (id: number) =>
  (deployments as Record<string, { factory?: string }>)[String(id)]?.factory as
    | Address
    | undefined;
function Art() {
  return (
    <svg
      className="hero-art"
      viewBox="0 0 410 224"
      aria-hidden="true"
      fill="none"
    >
      <defs>
        <pattern id="grid" width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M18 0H0V18" stroke="#37554e" strokeWidth=".55" />
        </pattern>
        <linearGradient id="fade">
          <stop stopColor="#142821" stopOpacity="0" />
          <stop offset="1" stopColor="#142821" stopOpacity=".2" />
        </linearGradient>
      </defs>
      <rect width="410" height="224" fill="url(#grid)" opacity=".55" />
      <g stroke="#6da78f" strokeWidth="1" opacity=".65">
        {Array.from({ length: 9 }, (_, i) => (
          <path
            key={i}
            d={`M-30 ${185 + i * 8} C 60 ${105 + i * 8}, 115 ${238 + i * 3}, 205 ${143 + i * 7} S 330 ${65 + i * 8}, 440 ${92 + i * 9}`}
          />
        ))}
      </g>
      <g stroke="#a3d8be" strokeWidth="1.25" strokeLinejoin="round">
        <path d="M85 151 228 84 354 129 212 196Z" fill="#1c3930" />
        <path d="M85 151v10l127 47 142-67v-12M212 196v12" />
        <path d="m142 133 76-36 77 28-76 37Z" fill="#27483a" />
        <path
          d="M142 133v-39l77 28v40m0-40 76-37v40m-153-31 76-36 77 27-76 37Z"
          fill="#244336"
        />
        <path d="m142 94 76-36 77 27-76 37Z" fill="#305242" />
        <path d="m163 94 54-26 56 20-54 27Z" />
        <path d="m177 92 41-19 40 15-40 20Z" />
        {Array.from({ length: 7 }, (_, i) => (
          <path key={i} d={`M${151 + i * 9} ${99 + i * 3.3}v31`} />
        ))}
        {Array.from({ length: 6 }, (_, i) => (
          <path key={i} d={`M${228 + i * 10} ${120 - i * 4.8}v30`} />
        ))}
        <path d="M111 148v-15l15-7 15 5v15l-15 7Z M111 133l15 6 15-8m-15 8v14" />
        <path d="M297 139v-15l14-7 15 5v15l-15 7Z M297 124l14 6 15-8m-15 8v14" />
      </g>
      <g fill="#a4e6c6">
        <circle cx="218" cy="58" r="2.4" />
        <circle cx="85" cy="151" r="2" />
        <circle cx="354" cy="129" r="2" />
      </g>
      <g stroke="#75ac94" strokeDasharray="3 4" opacity=".8">
        <path d="M218 58V22h65M354 129h32V99" />
        <path d="M85 151H57v-24" />
      </g>
      <g fill="#9dc9b2" fontFamily="monospace" fontSize="8">
        <text x="288" y="25">
          FIG. 01
        </text>
        <text x="300" y="210">
          ASSURANCE / 01
        </text>
      </g>
    </svg>
  );
}

export default function Assurance({ path }: { path: string }) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState("All statuses"),
    [categoryFilter, setCategoryFilter] = useState("All categories"),
    [assetFilter, setAssetFilter] = useState("All assets"),
    [progressFilter, setProgressFilter] = useState("Any progress"),
    [deadlineFilter, setDeadlineFilter] = useState("Any deadline"),
    [sort, setSort] = useState("Recently created"),
    [view, setView] = useState("grid");
  const [activity, setActivity] = useState<ActivityRecord[]>([]),
    [activityLoading, setActivityLoading] = useState(true),
    [activityError, setActivityError] = useState(""),
    [personal, setPersonal] = useState<Record<string, bigint>>({});
  const [chainId, setChainId] = useState(31337),
    [wallet, setWallet] = useState<Address>(),
    [walletChain, setWalletChain] = useState<number>(),
    [menu, setMenu] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [search, setSearch] = useState(""),
    [theme, setTheme] = useState("dark"),
    [notice, setNotice] = useState(""),
    [refresh, setRefresh] = useState(0);
  const chain = chains.find((c) => c.id === chainId) ?? chains[0];
  useEffect(() => {
    if (!["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname))
      setChainId(11155111);
  }, []);
  useEffect(() => {
    const id = Number(path.split("/")[2]);
    if (path.startsWith("/pools/") && chains.some((c) => c.id === id))
      setChainId(id);
  }, [path]);
  useEffect(() => {
    const t = localStorage.getItem("assurance-theme") || "dark";
    setTheme(t);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("assurance-theme", theme);
  }, [theme]);
  const poolQuery = useQuery({
    queryKey: ["pools", chainId, refresh],
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === chainId ? previous : undefined,
    queryFn: async () =>
      (await loadPools(chain, factoryFor(chainId))).filter((p) =>
        assetFor(chainId, p.asset),
      ),
  });
  const pools = poolQuery.data ?? EMPTY_POOLS;
  const loading = poolQuery.isPending;
  const error = poolQuery.isError
    ? "Unable to read the network. Check the RPC connection and try again."
    : "";
  useEffect(() => {
    let live = true;
    setActivity([]);
    setActivityError("");
    setActivityLoading(pools.length > 0);
    if (pools.length)
      loadActivity(
        chain,
        pools,
        BigInt(
          (deployments as Record<string, { block?: number }>)[String(chainId)]
            ?.block ?? 0,
        ),
        factoryFor(chainId),
      )
        .then((a) => {
          if (live) setActivity(a);
        })
        .catch(() => {
          if (live)
            setActivityError("Activity history could not be retrieved.");
        })
        .finally(() => {
          if (live) setActivityLoading(false);
        });
    return () => {
      live = false;
    };
  }, [chain, chainId, pools]);
  useEffect(() => {
    const timer = setInterval(() => setRefresh((v) => v + 1), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let live = true;
    setPersonal({});
    if (wallet && pools.length) {
      const rpc = client(chain);
      Promise.all(
        pools.map(
          async (p) =>
            [
              p.address,
              await rpc.readContract({
                address: p.address,
                abi: poolAbi,
                functionName: "contributionOf",
                args: [wallet],
              }),
            ] as const,
        ),
      )
        .then((entries) => {
          if (live) setPersonal(Object.fromEntries(entries));
        })
        .catch(() => {});
    }
    return () => {
      live = false;
    };
  }, [wallet, chain, pools]);
  const walletKind = useRef<"injected" | "walletconnect" | undefined>(
    undefined,
  );
  const selectedProvider = useRef<EIP1193Provider | undefined>(undefined);
  const [walletDialog, setWalletDialog] = useState(false),
    [isLocal, setIsLocal] = useState(true);
  useEffect(() => {
    setIsLocal(
      ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname),
    );
  }, []);
  const provider = () =>
    selectedProvider.current ??
    (window as unknown as { ethereum?: EIP1193Provider }).ethereum;
  function connect() {
    setWalletDialog(true);
  }
  async function openWallet(kind: "injected" | "walletconnect") {
    try {
      walletKind.current = kind;
      if (kind === "walletconnect") {
        const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;
        if (!projectId) throw Error("WalletConnect is not configured.");
        const { EthereumProvider } =
          await import("@walletconnect/ethereum-provider");
        const wc = await EthereumProvider.init({
          projectId,
          chains: [chainId],
          showQrModal: true,
          rpcMap: { [chainId]: chain.rpcUrls.default.http[0] },
        });
        await wc.connect();
        selectedProvider.current = wc as unknown as EIP1193Provider;
      } else {
        const { connectInjected } = await import("./wagmi-wallet");
        const result = await connectInjected();
        selectedProvider.current = result.provider;
        setWallet(result.accounts[0]);
        setWalletChain(result.chainId);
        setWalletDialog(false);
        return;
      }
      const p = provider();
      if (!p) throw Error("Install an injected wallet to connect.");
      const w = createWalletClient({ transport: custom(p) });
      const a = await w.requestAddresses();
      setWallet(a[0]);
      setWalletChain(await w.getChainId());
      setWalletDialog(false);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Wallet connection failed");
    }
  }
  useEffect(() => {
    const p = provider() as unknown as {
      on?: (n: string, f: (v: unknown) => void) => void;
      removeListener?: (n: string, f: (v: unknown) => void) => void;
    };
    if (!p?.on) return;
    const a = (v: unknown) => setWallet((v as Address[])[0]);
    const c = (v: unknown) => setWalletChain(Number(v));
    p.on("accountsChanged", a);
    p.on("chainChanged", c);
    return () => {
      p.removeListener?.("accountsChanged", a);
      p.removeListener?.("chainChanged", c);
    };
  }, [wallet]);
  async function switchChain() {
    try {
      const p = provider();
      if (!p) throw Error("Connect a wallet first.");
      await p.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0x" + chainId.toString(16) }],
      });
      setWalletChain(chainId);
    } catch {
      setNotice(
        "Could not switch networks. Add the selected network to your wallet first.",
      );
    }
  }
  async function transact(
    kind: "contribute" | "release" | "claimRefund" | "create" | "approve",
    address: Address,
    args: readonly unknown[] = [],
    value = 0n,
  ) {
    try {
      if (!wallet) {
        await connect();
        return;
      }
      if (walletChain !== chainId) {
        await switchChain();
        return;
      }
      const p = provider();
      if (!p) throw Error("Wallet unavailable");
      const rpc = client(chain);
      const data = encodeFunctionData({
        abi:
          kind === "create"
            ? factoryAbi
            : kind === "approve"
              ? tokenAbi
              : poolAbi,
        functionName: kind === "create" ? "createPool" : kind,
        args,
      } as never);
      await rpc.call({ account: wallet, to: address, data, value });
      await rpc.estimateGas({ account: wallet, to: address, data, value });
      const w = createWalletClient({
        chain,
        account: wallet,
        transport: custom(p),
      });
      setNotice("Confirm the transaction in your wallet.");
      const hash = await w.sendTransaction({ chain, to: address, data, value });
      setNotice("Transaction pending · " + short(hash));
      let replacementCancelled = false;
      const receipt = await rpc.waitForTransactionReceipt({
        hash,
        confirmations: Math.max(
          1,
          Number(process.env.NEXT_PUBLIC_CONFIRMATIONS) || 1,
        ),
        onReplaced: (replacement) => {
          replacementCancelled = replacement.reason !== "repriced";
          setNotice("Transaction replaced. Waiting for confirmation.");
        },
      });
      if (replacementCancelled)
        throw Error(
          "Transaction was cancelled or replaced with a different transaction.",
        );
      if (receipt.status !== "success") throw Error("Transaction reverted");
      setNotice("Transaction confirmed · " + short(receipt.transactionHash));
      setRefresh((v) => v + 1);
      return receipt;
    } catch (e) {
      setNotice(
        e instanceof Error ? e.message.slice(0, 220) : "Transaction failed",
      );
    }
  }
  const totals = useMemo(() => {
    const native = pools.filter((p) => p.asset === zero);
    return {
      accepted: native.reduce((a, p) => a + p.accepted, 0n),
      released: native.reduce((a, p) => a + p.released, 0n),
      refundable: native
        .filter((p) => p.state === 2)
        .reduce((a, p) => a + p.accepted - p.refunded, 0n),
      active: pools.filter((p) => p.state === 0).length,
      success: pools.filter((p) => p.state === 1 || p.state === 3).length,
    };
  }, [pools]);
  const [viewNow] = useState(() => Date.now());
  const filtered = pools
    .filter(
      (p) =>
        (p.name + " " + p.category)
          .toLowerCase()
          .includes(search.toLowerCase()) &&
        (statusFilter === "All statuses" || states[p.state] === statusFilter) &&
        (categoryFilter === "All categories" ||
          p.category === categoryFilter) &&
        (assetFilter === "All assets" ||
          p.asset.toLowerCase() === assetFilter.toLowerCase()) &&
        (progressFilter === "Any progress" ||
          (progressFilter === "At least 50%"
            ? p.accepted * 2n >= p.target
            : p.accepted * 2n < p.target)) &&
        (deadlineFilter === "Any deadline" ||
          Number(p.deadline) * 1000 <= viewNow + 7 * 86400000),
    )
    .sort((a, b) =>
      sort === "Ending soon"
        ? Number(a.deadline - b.deadline)
        : sort === "Closest to funded"
          ? Number(
              (b.accepted * 10000n) / b.target -
                (a.accepted * 10000n) / a.target,
            )
          : Number(b.createdAt - a.createdAt),
    );
  const detail = path.startsWith("/pools/")
    ? pools.find(
        (p) =>
          p.address.toLowerCase() === path.split("/").at(-1)?.toLowerCase(),
      )
    : undefined;
  const title =
    [...nav, ...resources].find((n) => n[1] === path)?.[0] ||
    (path === "/create" ? "Create pool" : "Pool details");
  const overview = path === "/";
  return (
    <div className={"shell " + (collapsed ? "collapsed" : "")}>
      <aside className={menu ? "side open" : "side"}>
        <div className="brand">
          <div className="mark">
            <span />
            <span />
            <span />
          </div>
          <div className="brandtext">
            Assurance<small>PUBLIC GOODS PROTOCOL</small>
          </div>
          <button
            className="collapse"
            aria-label="Collapse sidebar"
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeftClose size={17} />
          </button>
        </div>
        <div className="navlabel">WORKSPACE</div>
        <nav>
          {nav.map(([label, url, Icon]) => (
            <Link
              key={url}
              href={url}
              onClick={() => setMenu(false)}
              className={path === url ? "active" : ""}
            >
              <Icon size={19} />
              <span>{label}</span>
              {path === url && <b />}
            </Link>
          ))}
        </nav>
        <div className="navlabel resource-label">RESOURCES</div>
        <nav>
          {resources.map(([label, url, Icon]) => (
            <Link
              key={url}
              href={url}
              onClick={() => setMenu(false)}
              className={path === url ? "active" : ""}
            >
              <Icon size={19} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebottom">
          <div className="shield">
            <ShieldCheck size={20} />
          </div>
          <div>
            <strong>Testnet environment</strong>
            <small>Unaudited · test funds only</small>
          </div>
        </div>
      </aside>
      {menu && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <div className="main">
        <header>
          <button
            className="mobilemenu"
            onClick={() => setMenu(true)}
            aria-label="Open navigation"
          >
            <Menu />
          </button>
          <div className="crumb">
            Workspace <span>/</span> <strong>{title}</strong>
          </div>
          <div className="topactions">
            <form
              className="globalsearch"
              onSubmit={(e) => {
                e.preventDefault();
                router.push("/pools");
              }}
            >
              <Search size={16} />
              <input
                aria-label="Search pools"
                placeholder="Search pools"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </form>
            <label className="network">
              <Network size={15} />
              <select
                aria-label="Network"
                value={chainId}
                onChange={(e) => setChainId(Number(e.target.value))}
              >
                {chains
                  .filter((c) => isLocal || c.id !== 31337)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
              <ChevronDown size={14} />
            </label>
            <button className="wallet" onClick={connect}>
              <Wallet size={17} />
              {wallet ? short(wallet) : "Connect wallet"}
            </button>
          </div>
        </header>
        <main>
          <Dialog.Root open={walletDialog} onOpenChange={setWalletDialog}>
            <Dialog.Portal>
              <Dialog.Overlay className="dialogoverlay" />
              <Dialog.Content className="walletdialog">
                <Dialog.Title>
                  {wallet ? "Connected wallet" : "Connect wallet"}
                </Dialog.Title>
                <Dialog.Description>
                  {wallet
                    ? "Your wallet is connected to this workspace."
                    : "Choose a wallet to interact with the selected test network."}
                </Dialog.Description>
                {wallet ? (
                  <>
                    <p>
                      <code>{wallet}</code>
                    </p>
                    <button
                      className="walletchoice"
                      onClick={() => void navigator.clipboard.writeText(wallet)}
                    >
                      Copy address
                    </button>
                    <button
                      className="walletchoice"
                      onClick={() => {
                        const p = selectedProvider.current as
                          | (EIP1193Provider & {
                              disconnect?: () => Promise<void>;
                            })
                          | undefined;
                        if (walletKind.current === "injected") {
                          void import("./wagmi-wallet")
                            .then((m) => m.disconnectInjected())
                            .catch(() => {});
                        } else if (p?.disconnect)
                          void p.disconnect().catch(() => {});
                        selectedProvider.current = undefined;
                        setWallet(undefined);
                        setWalletChain(undefined);
                        setWalletDialog(false);
                      }}
                    >
                      Disconnect
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="walletchoice"
                      onClick={() => void openWallet("injected")}
                    >
                      <Wallet size={18} /> Browser wallet{" "}
                      <ArrowRight size={16} />
                    </button>
                    {process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID && (
                      <button
                        className="walletchoice"
                        onClick={() => void openWallet("walletconnect")}
                      >
                        <Network size={18} /> WalletConnect{" "}
                        <ArrowRight size={16} />
                      </button>
                    )}
                  </>
                )}
                <Dialog.Close asChild>
                  <button
                    className="dialogclose"
                    aria-label="Close wallet dialog"
                  >
                    <X size={18} />
                  </button>
                </Dialog.Close>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          {notice && (
            <div className="notice" role="status">
              {notice}
              <button
                aria-label="Dismiss notification"
                onClick={() => setNotice("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {!factoryFor(chainId) && (
            <div className="notice">
              No deployment is configured for this network.
            </div>
          )}
          {overview ? (
            <>
              <div className="pagehead">
                <div>
                  <div className="eyebrow">
                    <span className="dot" /> PROTOCOL WORKSPACE
                  </div>
                  <h1>Overview</h1>
                  <p>A transparent view of public-good funding.</p>
                </div>
                <Link className="primary" href="/create">
                  <Plus size={18} /> Create pool
                </Link>
              </div>
              <section className="hero">
                <div className="hero-copy">
                  <div className="hero-tag">
                    <ShieldCheck size={14} /> ASSURANCE PROTOCOL
                  </div>
                  <h2>
                    Fund what matters.
                    <br />
                    <em>Together.</em>
                  </h2>
                  <p>
                    Public goods, funded with clear terms. Every contribution is
                    held until its funding target is met.
                  </p>
                  <Link href="/pools" className="hero-link">
                    Explore funding pools <ArrowRight size={17} />
                  </Link>
                </div>
                <Art />
              </section>
              <div className="sectionhead">
                <div>
                  <div className="eyebrow">NETWORK SNAPSHOT</div>
                  <h2>Protocol metrics</h2>
                </div>
                <span className="subtle">
                  <span className="dot" /> {chain.name}
                </span>
              </div>
              <div className="metrics">
                {[
                  [
                    "Total contributions",
                    amount(totals.accepted) + " ETH",
                    "Native asset · accepted",
                    ArrowDownLeft,
                  ],
                  [
                    "Active pools",
                    String(totals.active),
                    "Currently funding",
                    Layers3,
                  ],
                  [
                    "Successfully funded",
                    String(totals.success),
                    "Target reached",
                    ShieldCheck,
                  ],
                  [
                    "Claimable refunds",
                    amount(totals.refundable) + " ETH",
                    "Native asset · outstanding",
                    ArrowDownLeft,
                  ],
                  [
                    "Funds released",
                    amount(totals.released) + " ETH",
                    "Native asset · settled",
                    ArrowUpRight,
                  ],
                ].map(([l, v, d, Icon]) => {
                  const I = Icon as typeof Activity;
                  return (
                    <article className="metric" key={String(l)}>
                      <div className="metric-top">
                        <span>{String(l)}</span>
                        <I size={18} />
                      </div>
                      <strong>{loading ? "—" : error ? "—" : String(v)}</strong>
                      <small>{String(d)}</small>
                    </article>
                  );
                })}
              </div>
              <div className="dashboard">
                <section className="panel chartpanel">
                  <div className="panelhead">
                    <div>
                      <div className="eyebrow">FUNDING ACTIVITY</div>
                      <h2>Funding overview</h2>
                    </div>
                    <span className="pill">All time</span>
                  </div>
                  <Chart pools={pools} records={activity} />
                  <div className="chartfoot">
                    <span>
                      <i /> Accepted contributions
                    </span>
                    <span>Native ETH</span>
                  </div>
                </section>
                <section className="panel outcome">
                  <div className="eyebrow">POOL LIFECYCLE</div>
                  <h2>Funding outcomes</h2>
                  <div
                    className="ring"
                    style={{
                      background: pools.length
                        ? `conic-gradient(#4fd1a1 0 ${(totals.success / pools.length) * 100}%, #f5b960 0 ${((totals.success + pools.filter((p) => p.state === 0).length) / pools.length) * 100}%, #526276 0)`
                        : "#273141",
                    }}
                  >
                    <div>
                      <strong>{pools.length}</strong>
                      <small>pools</small>
                    </div>
                  </div>
                  <div className="legend">
                    {[
                      ["Funded", totals.success, "#4fd1a1"],
                      ["Funding", totals.active, "#f5b960"],
                      [
                        "Expired",
                        pools.filter((p) => p.state === 2).length,
                        "#526276",
                      ],
                    ].map(([l, n, c]) => (
                      <div key={String(l)}>
                        <i style={{ background: String(c) }} />
                        {l}
                        <strong>{n}</strong>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
              <div className="sectionhead">
                <div>
                  <div className="eyebrow">DISCOVER</div>
                  <h2>Public-good pools</h2>
                </div>
                <Link className="textlink" href="/pools">
                  View all pools <ArrowRight size={16} />
                </Link>
              </div>
              <PoolList
                records={
                  activityLoading || activityError ? undefined : activity
                }
                pools={filtered.filter((p) => p.state === 0).slice(0, 3)}
                loading={loading}
                error={error}
              />
              <div className="sectionhead">
                <h2>Upcoming deadlines</h2>
              </div>
              <section className="panel">
                {pools.filter((p) => p.state === 0).length ? (
                  <ul>
                    {pools
                      .filter((p) => p.state === 0)
                      .sort((a, b) => Number(a.deadline - b.deadline))
                      .slice(0, 4)
                      .map((p) => (
                        <li key={p.address}>
                          <Link
                            className="textlink"
                            href={"/pools/" + p.chainId + "/" + p.address}
                          >
                            {p.name}
                          </Link>{" "}
                          ·{" "}
                          {new Date(Number(p.deadline) * 1000).toLocaleString()}
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p>No active deadlines on this network.</p>
                )}
              </section>
              <div className="sectionhead">
                <div>
                  <div className="eyebrow">NETWORK RECORDS</div>
                  <h2>Recent activity</h2>
                </div>
                <Link className="textlink" href="/activity">
                  View history <ArrowRight size={16} />
                </Link>
              </div>
              <ActivityList
                records={activity.slice(0, 5)}
                pools={pools}
                error={activityLoading ? "Loading activity…" : activityError}
              />
            </>
          ) : path === "/contributions" && wallet ? (
            <Personal
              pools={pools}
              records={activity}
              wallet={wallet}
              balances={personal}
              transact={transact}
            />
          ) : path === "/my-pools" && wallet ? (
            <MyPools
              pools={pools}
              records={activity}
              wallet={wallet}
              transact={transact}
            />
          ) : path === "/analytics" ? (
            <Analytics
              pools={pools}
              records={activity}
              network={chain.name}
              chainId={chainId}
            />
          ) : path === "/activity" ? (
            <>
              <div className="eyebrow">ON-CHAIN RECORDS</div>
              <h1>Transaction history</h1>
              <p>Confirmed lifecycle events on {chain.name}.</p>
              <ActivityList
                records={activity}
                pools={pools}
                error={activityLoading ? "Loading activity…" : activityError}
              />
            </>
          ) : path === "/create" ? (
            <Create
              onCreate={transact}
              factory={factoryFor(chainId)}
              chainId={chainId}
              wallet={wallet}
            />
          ) : path === "/settings" ? (
            <>
              <h1>Settings</h1>
              <section className="panel">
                <h2>Appearance</h2>
                <label>
                  Theme{" "}
                  <select
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                  >
                    <option>dark</option>
                    <option>light</option>
                    <option>system</option>
                  </select>
                </label>
              </section>
            </>
          ) : path === "/docs" ||
            path === "/security" ||
            path === "/contracts" ? (
            <Info
              path={path}
              chainId={chainId}
              factory={factoryFor(chainId)}
              pools={pools}
            />
          ) : path.startsWith("/pools/") ? (
            detail ? (
              <Detail
                pool={detail}
                records={activity.filter(
                  (r) => r.pool.toLowerCase() === detail.address.toLowerCase(),
                )}
                activityError={
                  activityLoading
                    ? "Loading contribution activity…"
                    : activityError
                }
                transact={transact}
                wallet={wallet}
                chain={chain}
              />
            ) : (
              <Empty
                text={
                  loading
                    ? "Loading pool…"
                    : "Pool unavailable on the selected network."
                }
              />
            )
          ) : (
            <>
              <div className="pagehead">
                <div>
                  <div className="eyebrow">PROTOCOL WORKSPACE</div>
                  <h1>{title}</h1>
                  <p>
                    {path === "/pools"
                      ? "Discover public goods with transparent funding terms."
                      : path === "/analytics"
                        ? "Network-specific funding and settlement data."
                        : "On-chain records for the selected network."}
                  </p>
                </div>
                {path === "/pools" && (
                  <Link href="/create" className="primary">
                    <Plus size={18} /> Create pool
                  </Link>
                )}
              </div>
              {path === "/analytics" && (
                <section className="panel">
                  <h2>Funding overview</h2>
                  <Chart pools={pools} records={activity} />
                  <p>
                    Accepted native ETH, grouped by contribution transaction.
                    Token balances are excluded.
                  </p>
                </section>
              )}
              {path === "/pools" && (
                <div className="filters">
                  <label>
                    <Search size={17} />
                    <input
                      placeholder="Search pools or categories"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label="Funding status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    {["All statuses", ...states].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Category"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    {[
                      "All categories",
                      ...new Set(pools.map((p) => p.category)),
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Funding asset"
                    value={assetFilter}
                    onChange={(e) => setAssetFilter(e.target.value)}
                  >
                    <option value="All assets">All assets</option>
                    {assetsFor(chainId).map((a) => (
                      <option key={a.address} value={a.address}>
                        {a.symbol}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Funding progress"
                    value={progressFilter}
                    onChange={(e) => setProgressFilter(e.target.value)}
                  >
                    {["Any progress", "At least 50%", "Below 50%"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Deadline"
                    value={deadlineFilter}
                    onChange={(e) => setDeadlineFilter(e.target.value)}
                  >
                    {["Any deadline", "Within 7 days"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Sort pools"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    {[
                      "Recently created",
                      "Ending soon",
                      "Closest to funded",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => setView(view === "grid" ? "table" : "grid")}
                  >
                    {view === "grid" ? "Table view" : "Grid view"}
                  </button>
                </div>
              )}
              {["/contributions", "/my-pools"].includes(path) && !wallet ? (
                <section className="panel">
                  <h2>Connect your wallet</h2>
                  <p>Your wallet identifies your on-chain activity.</p>
                  <button className="primary" onClick={connect}>
                    Connect wallet
                  </button>
                </section>
              ) : path === "/pools" && view === "table" ? (
                <PoolTable pools={filtered} />
              ) : (
                <PoolList
                  records={
                    activityLoading || activityError ? undefined : activity
                  }
                  pools={filtered.filter((p) =>
                    path === "/my-pools"
                      ? p.creator.toLowerCase() === wallet?.toLowerCase() ||
                        p.beneficiary.toLowerCase() === wallet?.toLowerCase()
                      : true,
                  )}
                  loading={loading}
                  error={error}
                />
              )}
            </>
          )}
        </main>
        <footer>
          Assurance <span>Immutable terms · Transparent settlement</span>
          <span>Testnet only</span>
        </footer>
      </div>
    </div>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <div className="empty">
      <Layers3 size={22} />
      <strong>{text}</strong>
    </div>
  );
}
function contributorLabel(records: ActivityRecord[], address: Address) {
  const count = new Set(
    records
      .filter(
        (record) =>
          record.kind === "Contributed" &&
          record.pool.toLowerCase() === address.toLowerCase(),
      )
      .map((record) => record.account?.toLowerCase())
      .filter(Boolean),
  ).size;
  return count + (count === 1 ? " contributor" : " contributors");
}

function PoolList({
  pools,
  records,
  loading,
  error,
}: {
  pools: Pool[];
  records?: ActivityRecord[];
  loading: boolean;
  error: string;
}) {
  const [now] = useState(() => Date.now());
  if (loading || error || !pools.length)
    return (
      <Empty
        text={
          loading
            ? "Loading on-chain pools…"
            : error || "No pools found on this network yet."
        }
      />
    );
  return (
    <div className="poolgrid">
      {pools.map((p) => (
        <Link
          key={p.address}
          href={"/pools/" + p.chainId + "/" + p.address}
          className="poolcard"
        >
          <Cover pool={p} />
          <div className="cardbody">
            <Status state={p.state} />
            <h3>{p.name}</h3>
            <p>{p.description}</p>
            <div className="cardmeta">
              <span>{chains.find((c) => c.id === p.chainId)?.name}</span>
              {records && <span>{contributorLabel(records, p.address)}</span>}
              <span>
                {p.state === 0
                  ? Math.max(
                      0,
                      Math.ceil((Number(p.deadline) * 1000 - now) / 3600000),
                    ) + " hours remaining"
                  : new Date(Number(p.deadline) * 1000).toLocaleDateString()}
              </span>
            </div>
            <div className="progress">
              <i
                style={{
                  width:
                    Math.min(
                      100,
                      Number((p.accepted * 10000n) / p.target) / 100,
                    ) + "%",
                }}
              />
            </div>
            <div className="cardnumbers">
              <strong>
                {poolAmount(p.accepted, p)} / {poolAmount(p.target, p)}{" "}
                {poolSymbol(p)}
              </strong>
              <ArrowRight size={16} />
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
function Chart({
  pools,
  records,
}: {
  pools: Pool[];
  records: ActivityRecord[];
}) {
  const nativePools = new Set(
    pools.filter((p) => p.asset === zero).map((p) => p.address.toLowerCase()),
  );
  const sorted = records
    .filter(
      (r) =>
        r.kind === "Contributed" &&
        r.timestamp !== undefined &&
        nativePools.has(r.pool.toLowerCase()),
    )
    .sort((a, b) => Number(a.block - b.block) || a.index - b.index);
  const vals = sorted.reduce<number[]>(
    (values, record) => [
      ...values,
      (values.at(-1) ?? 0) + Number(record.amount ?? 0n) / 1e18,
    ],
    [],
  );
  const max = Math.max(1, ...vals);
  const pts = vals.map((v, i) => [
    40 + ((i + 1) * 530) / Math.max(1, vals.length),
    135 - (v / max) * 110,
  ]);
  const d = pts.length
    ? "M40 135 " + pts.map(([x, y]) => "L" + x + " " + y).join(" ")
    : "";
  return (
    <div className="chart">
      <svg
        viewBox="0 0 600 160"
        role="img"
        aria-label="Cumulative native ETH contributions by transaction"
      >
        <defs>
          <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#4fd1a1" stopOpacity=".28" />
            <stop offset="1" stopColor="#4fd1a1" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[25, 62, 99, 135].map((y, i) => (
          <g key={y}>
            <path
              d={`M40 ${y}H580`}
              stroke="var(--border)"
              strokeDasharray="3 4"
            />
            <text x="2" y={y + 4} fill="var(--muted)" fontSize="10">
              {((max * (3 - i)) / 3).toFixed(1)}
            </text>
          </g>
        ))}
        {d && (
          <>
            <path d={d + " L570 135 Z"} fill="url(#area)" />
            <path d={d} fill="none" stroke="#4fd1a1" strokeWidth="2.5" />
          </>
        )}
      </svg>
      {!vals.length && (
        <span className="chartempty">No funding activity yet</span>
      )}
      {vals.length > 0 && (
        <details>
          <summary>Chart data</summary>
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Cumulative ETH</th>
              </tr>
            </thead>
            <tbody>
              {vals.map((value, i) => (
                <tr key={sorted[i].hash + ":" + sorted[i].index}>
                  <td>
                    {new Date(
                      Number(sorted[i].timestamp) * 1000,
                    ).toLocaleString()}
                  </td>
                  <td>
                    {value.toLocaleString("en-US", {
                      maximumFractionDigits: 4,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  );
}
type Tx = (
  kind: "contribute" | "release" | "claimRefund" | "create" | "approve",
  address: Address,
  args?: readonly unknown[],
  value?: bigint,
) => Promise<unknown>;
function Detail({
  pool: p,
  records,
  activityError,
  transact,
  wallet,
  chain,
}: {
  pool: Pool;
  records: ActivityRecord[];
  activityError: string;
  transact: Tx;
  wallet?: Address;
  chain: Chain;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [inputError, setInputError] = useState("");
  const [balance, setBalance] = useState<bigint>(),
    [personal, setPersonal] = useState<bigint>(),
    [allowance, setAllowance] = useState<bigint>(),
    [inputAmount, setInputAmount] = useState(""),
    [fee, setFee] = useState<bigint>(),
    [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!wallet) {
      setBalance(undefined);
      setPersonal(undefined);
      return;
    }
    let live = true;
    const rpc = client(chain);
    Promise.all([
      p.asset === zero
        ? rpc.getBalance({ address: wallet })
        : rpc.readContract({
            address: p.asset,
            abi: tokenAbi,
            functionName: "balanceOf",
            args: [wallet],
          }),
      rpc.readContract({
        address: p.address,
        abi: poolAbi,
        functionName: "contributionOf",
        args: [wallet],
      }),
      p.asset === zero
        ? Promise.resolve(0n)
        : rpc.readContract({
            address: p.asset,
            abi: tokenAbi,
            functionName: "allowance",
            args: [wallet, p.address],
          }),
    ])
      .then(([b, c, a]) => {
        if (live) {
          setBalance(b);
          setPersonal(c);
          setAllowance(a);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [wallet, chain, p]);
  useEffect(() => {
    setFee(undefined);
    if (!wallet || p.state !== 0 || !inputAmount) return;
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const n = parseAssetUnits(inputAmount, poolDecimals(p));
        if (n <= 0n || n > p.target - p.accepted) return;
        const rpc = client(chain);
        const data = encodeFunctionData({
          abi: poolAbi,
          functionName: "contribute",
          args: [n],
        });
        const gas = await rpc.estimateGas({
          account: wallet,
          to: p.address,
          data,
          value: p.asset === zero ? n : 0n,
        });
        const price = await rpc.getGasPrice();
        if (live) setFee(gas * price);
      } catch {}
    }, 400);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [wallet, chain, p, inputAmount]);

  async function approve() {
    try {
      if (!wallet) throw Error("Connect your wallet first.");
      const n = parseAssetUnits(inputRef.current?.value ?? "", poolDecimals(p));
      if (n <= 0n) throw Error();
      await transact("approve", p.asset, [p.address, n]);
    } catch {
      setInputError("Enter a valid token amount and connect your wallet.");
    }
  }
  function contribute() {
    try {
      const n = parseAssetUnits(inputRef.current?.value ?? "", poolDecimals(p));
      if (n <= 0n || n > p.target - p.accepted) throw Error();
      void transact("contribute", p.address, [n], p.asset === zero ? n : 0n);
    } catch {
      setInputError("Enter an amount within the remaining target.");
    }
  }
  return (
    <>
      <div className="eyebrow">PUBLIC GOOD / POOL DETAILS</div>
      <h1>{p.name}</h1>
      <Status state={p.state} />
      <div className="detailgrid">
        <section className="panel">
          <Cover pool={p} large />
          <h2>Project proposal</h2>
          <p>{p.description}</p>
          {p.proposal && (
            <>
              <h3>Detailed proposal</h3>
              <p>{p.proposal}</p>
            </>
          )}
          {p.location && <p>Location · {p.location}</p>}
          {p.beneficiaryDetails && (
            <p>Beneficiary details · {p.beneficiaryDetails}</p>
          )}
          {p.schedule && <p>Delivery schedule · {p.schedule}</p>}
          {p.budget && (
            <>
              <h3>Funding breakdown</h3>
              <p>{p.budget}</p>
            </>
          )}
          {p.deliverables && (
            <>
              <h3>Expected deliverables</h3>
              <p>{p.deliverables}</p>
            </>
          )}
          {p.milestones && (
            <>
              <h3>Milestones</h3>
              <p>{p.milestones}</p>
            </>
          )}
          {p.links && (
            <>
              <h3>Supporting links</h3>
              <p>{p.links}</p>
            </>
          )}
          <h3>Immutable terms</h3>
          <p>
            Beneficiary · <code>{p.beneficiary}</code>
          </p>
          <p>
            Pool · <code>{p.address}</code>{" "}
            <button
              aria-label="Copy pool address"
              onClick={() => void navigator.clipboard.writeText(p.address)}
            >
              Copy
            </button>
            {chain.blockExplorers && (
              <a
                className="textlink"
                href={
                  chain.blockExplorers.default.url + "/address/" + p.address
                }
                target="_blank"
                rel="noreferrer"
              >
                {" "}
                View on explorer
              </a>
            )}
          </p>
          <div className="sectionhead">
            <h3>Contribution activity</h3>
          </div>
          <ActivityList
            records={records.filter((r) => r.kind === "Contributed")}
            pools={[p]}
            error={activityError}
          />
          <p>
            Creator-supplied metadata is unverified. Funding assurance does not
            guarantee delivery.
          </p>
        </section>
        <section className="panel">
          <div className="eyebrow">FUNDING TERMS</div>
          <h2>
            {poolAmount(p.accepted, p)} {poolSymbol(p)}
          </h2>
          <p>of {poolAmount(p.target, p)} target</p>
          <div className="progress">
            <i
              style={{ width: Number((p.accepted * 100n) / p.target) + "%" }}
            />
          </div>
          <p>
            Deadline · {new Date(Number(p.deadline) * 1000).toLocaleString()}
          </p>
          {p.state === 0 && (
            <p>
              Time remaining ·{" "}
              {Math.max(
                0,
                Math.ceil((Number(p.deadline) * 1000 - now) / 3600000),
              )}{" "}
              hours
            </p>
          )}
          {wallet && (
            <>
              <p>
                Wallet balance ·{" "}
                {balance === undefined ? "Unavailable" : poolAmount(balance, p)}{" "}
                {poolSymbol(p)}
              </p>
              <p>
                Recorded contribution ·{" "}
                {personal === undefined
                  ? "Unavailable"
                  : poolAmount(personal, p)}{" "}
                {poolSymbol(p)}
              </p>
            </>
          )}
          {fee !== undefined && (
            <p>Estimated network fee · {amount(fee)} ETH</p>
          )}
          {p.asset !== zero && allowance !== undefined && (
            <p>
              Approved allowance · {poolAmount(allowance, p)} {poolSymbol(p)}
            </p>
          )}
          {p.state === 0 && (
            <>
              <label>
                Contribution amount
                <input
                  ref={inputRef}
                  inputMode="decimal"
                  onChange={(e) => {
                    setInputError("");
                    setInputAmount(e.target.value);
                  }}
                  placeholder="0.00"
                />
              </label>
              {inputError && <p role="alert">{inputError}</p>}
              <button className="primary" onClick={contribute}>
                Contribute
              </button>
              {p.asset !== zero && (
                <button onClick={() => void approve()}>
                  Approve exact amount
                </button>
              )}
            </>
          )}
          {p.state === 1 && (
            <button
              className="primary"
              onClick={() => void transact("release", p.address)}
            >
              Release to beneficiary
            </button>
          )}
          {p.state === 2 && (
            <button
              className="primary"
              disabled={!wallet}
              onClick={() => void transact("claimRefund", p.address)}
            >
              Claim refund
            </button>
          )}
          {p.state === 3 && <p>Funds have been released.</p>}
        </section>
      </div>
    </>
  );
}
const schema = z.object({
  name: z.string().min(1, "Project title is required"),
  description: z.string().min(1, "Description is required"),
  proposal: z.string(),
  category: z.string().min(1),
  target: z.string().min(1),
  deadline: z.string().min(1),
  beneficiary: z
    .string()
    .regex(/^0x[0-9a-fA-F]{40}$/, "Enter a valid beneficiary address"),
  budget: z.string(),
  deliverables: z.string(),
  asset: z.string(),
  links: z.string(),
  milestones: z.string(),
  cover: z.string(),
  location: z.string(),
  schedule: z.string(),
  beneficiaryDetails: z.string(),
});
type Form = z.infer<typeof schema>;
const defaults: Form = {
  name: "",
  description: "",
  proposal: "",
  category: "Education",
  target: "",
  deadline: "",
  beneficiary: "",
  budget: "",
  deliverables: "",
  asset: "ETH",
  links: "",
  milestones: "",
  cover: "",
  location: "",
  schedule: "",
  beneficiaryDetails: "",
};
function Create({
  onCreate,
  factory,
  chainId,
}: {
  onCreate: Tx;
  factory?: Address;
  chainId: number;
  wallet?: Address;
}) {
  const [step, setStep] = useState(0),
    [created, setCreated] = useState<Address>();
  const {
    register,
    control,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<Form>({ defaultValues: defaults, resolver: zodResolver(schema) });
  const form = useWatch({ control, defaultValue: defaults }) as Form;
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const draft = localStorage.getItem("assurance-create-draft");
      if (draft) reset({ ...defaults, ...JSON.parse(draft) });
    } catch {}
    setReady(true);
  }, [reset]);
  const draftJson = JSON.stringify(form);
  useEffect(() => {
    if (ready) localStorage.setItem("assurance-create-draft", draftJson);
  }, [draftJson, ready]);
  const availableAssets = assetsFor(chainId);
  const field = (key: keyof Form, label: string, type = "text") => (
    <label>
      {label}
      {[
        "description",
        "proposal",
        "budget",
        "deliverables",
        "milestones",
      ].includes(key) ? (
        <textarea rows={key === "proposal" ? 5 : 3} {...register(key)} />
      ) : (
        <input type={type} {...register(key)} />
      )}
    </label>
  );
  async function submit() {
    try {
      if (!factory) throw Error("Deploy a factory on this network first.");
      if (!/^0x[0-9a-fA-F]{40}$/.test(form.beneficiary))
        throw Error("Enter a valid beneficiary address.");
      const selectedAsset =
        form.asset === "ETH"
          ? availableAssets[0]
          : availableAssets.find((a) => a.address === form.asset);
      if (!selectedAsset) throw Error("Select a configured funding asset.");
      const target = parseAssetUnits(form.target, selectedAsset.decimals);
      const deadline = BigInt(
        Math.floor(new Date(form.deadline).getTime() / 1000),
      );
      if (target <= 0n || deadline <= currentTimestamp())
        throw Error("Enter a positive target and future deadline.");
      if (form.cover && !/^https:\/\//.test(form.cover))
        throw Error("Cover image must use HTTPS.");
      const json = JSON.stringify({
        cover: form.cover,
        location: form.location,
        schedule: form.schedule,
        beneficiaryDetails: form.beneficiaryDetails,
        name: form.name,
        description: form.description,
        proposal: form.proposal,
        category: form.category,
        budget: form.budget,
        deliverables: form.deliverables,
        links: form.links,
        milestones: form.milestones,
      });
      const uri =
        "data:application/json;base64," +
        btoa(unescape(encodeURIComponent(json)));
      const metadataHash = keccak256(toBytes(json));
      if (
        keccak256(
          Uint8Array.from(atob(uri.split(",")[1]), (c) => c.charCodeAt(0)),
        ) !== metadataHash
      )
        throw Error("Metadata verification failed.");
      const receipt = (await onCreate("create", factory, [
        {
          beneficiary: form.beneficiary,
          asset: selectedAsset.address,
          target,
          deadline,
          metadataURI: uri,
          metadataHash,
        },
      ])) as TransactionReceipt | undefined;
      if (receipt) {
        for (const log of receipt.logs) {
          try {
            const event = decodeEventLog({
              abi: factoryAbi,
              data: log.data,
              topics: log.topics,
            });
            if (event.eventName === "PoolCreated") {
              setCreated(event.args.pool);
              break;
            }
          } catch {}
        }
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "Invalid terms");
    }
  }
  if (created)
    return (
      <section className="panel">
        <h1>Pool created</h1>
        <p>Your immutable funding agreement is on-chain.</p>
        <Link className="primary" href={"/pools/" + chainId + "/" + created}>
          View pool <ArrowRight size={16} />
        </Link>
      </section>
    );
  return (
    <>
      <div className="eyebrow">NEW FUNDING AGREEMENT</div>
      <h1>Create pool</h1>
      <p>Define the public good and its immutable funding terms.</p>
      <section className="panel wizard">
        <div className="steps">
          {["Details", "Terms", "Proposal", "Review"].map((s, i) => (
            <span className={i === step ? "current" : ""} key={s}>
              {i + 1}. {s}
            </span>
          ))}
        </div>
        {step === 0 && (
          <>
            {field("name", "Project title")}
            {field("description", "Description")}
            {field("category", "Category")}
            {field("links", "Supporting links")}
            {field("cover", "Cover image HTTPS URL")}
            {field("location", "Location, if applicable")}
          </>
        )}
        {step === 1 && (
          <>
            <label>
              Funding asset
              <select {...register("asset")}>
                <option>ETH</option>
                {availableAssets.slice(1).map((a) => (
                  <option key={a.address} value={a.address}>
                    {a.symbol} · test only
                  </option>
                ))}
              </select>
            </label>
            {field("target", "Target amount")}
            {field("deadline", "Deadline", "datetime-local")}
            {field("beneficiary", "Beneficiary address")}
          </>
        )}
        {step === 2 && (
          <>
            {field("proposal", "Detailed funding proposal")}
            {field("budget", "Budget breakdown")}
            {field("deliverables", "Deliverables")}
            {field("milestones", "Milestones")}
            {field("schedule", "Estimated delivery schedule")}
            {field("beneficiaryDetails", "Beneficiary details")}
          </>
        )}
        {step === 3 && (
          <>
            <h2>Review immutable terms</h2>
            <p>
              {form.name} · {form.target}{" "}
              {availableAssets.find((a) => a.address === form.asset)?.symbol ??
                "ETH"}
            </p>
            <p>
              Beneficiary · <code>{form.beneficiary}</code>
            </p>
            <p>Deadline · {form.deadline}</p>
            <p>These terms cannot be edited after deployment.</p>
            {form.asset === "ETH" && (
              <p>
                Verify that the beneficiary can receive ETH. A rejecting
                contract can permanently lock a funded pool.
              </p>
            )}
          </>
        )}
        {Object.values(errors).map((e, i) => (
          <p role="alert" key={i}>
            {e.message || "Check the funding terms and project details."}
          </p>
        ))}
        <div className="wizardactions">
          {step > 0 && <button onClick={() => setStep(step - 1)}>Back</button>}
          {step < 3 ? (
            <button
              className="primary"
              disabled={step === 0 && !form.name.trim()}
              onClick={() => setStep(step + 1)}
            >
              Continue <ArrowRight size={16} />
            </button>
          ) : (
            <Button
              variant="assurance"
              size="plain"
              onClick={() => void handleSubmit(submit)()}
            >
              Deploy pool
            </Button>
          )}
        </div>
      </section>
    </>
  );
}
function Info({
  path,
  chainId,
  factory,
  pools,
}: {
  path: string;
  chainId: number;
  factory?: Address;
  pools: Pool[];
}) {
  return (
    <>
      <div className="eyebrow">PROTOCOL RESOURCES</div>
      <h1>
        {path === "/docs"
          ? "Documentation"
          : path === "/security"
            ? "Security status"
            : "Contract explorer"}
      </h1>
      <section className="panel">
        <h2>
          {path === "/docs"
            ? "How assurance works"
            : path === "/security"
              ? "Independent audit required"
              : "Network deployment"}
        </h2>
        {path === "/docs" ? (
          <>
            <p>
              Contributions are accepted before the deadline until the exact
              target is reached. A funded pool releases its accounted funds to
              the fixed beneficiary.
            </p>
            <p>
              When the deadline passes without reaching the target, each
              contributor can claim their own refund.
            </p>
          </>
        ) : path === "/security" ? (
          <>
            <p>
              This protocol is unaudited. Use test funds only. Mainnet
              deployment is prohibited pending independent review.
            </p>
            <p>
              Immutable terms and pull refunds reduce custody risks. Token
              issuer controls and beneficiary inactivity remain risks.
            </p>
          </>
        ) : (
          <>
            <p>Chain ID · {chainId}</p>
            <p>
              Factory · <code>{factory || "No deployment configured"}</code>
            </p>
            {factory && (
              <button
                onClick={() => void navigator.clipboard.writeText(factory)}
              >
                Copy factory address
              </button>
            )}
            <details>
              <summary>Factory ABI</summary>
              <pre>{JSON.stringify(factoryAbi, null, 2)}</pre>
            </details>
            <h3>Discovered pool contracts</h3>
            {pools.length ? (
              <ul>
                {pools.map((p) => (
                  <li key={p.address}>
                    <Link
                      className="textlink"
                      href={"/pools/" + p.chainId + "/" + p.address}
                    >
                      {p.name}
                    </Link>{" "}
                    · <code>{p.address}</code>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No configured pools available.</p>
            )}
            <details>
              <summary>Pool ABI</summary>
              <pre>{JSON.stringify(poolAbi, null, 2)}</pre>
            </details>
          </>
        )}
      </section>
    </>
  );
}
const covers: Record<string, string> = {
  "Open-source accessibility toolkit": "accessibility",
  "Community solar installation": "solar",
  "Urban tree restoration": "trees",
  "Public library digitization": "library",
  "Clean-water monitoring network": "water",
  "Open scientific dataset": "science",
  "Community bicycle repair workshop": "bicycle",
  "Accessible pedestrian infrastructure": "infrastructure",
};
function Cover({ pool, large = false }: { pool: Pool; large?: boolean }) {
  const photo = pool.fictional ? covers[pool.name] : undefined;
  const coverUrl = photo ? "/images/" + photo + ".jpg" : pool.cover;
  return (
    <div
      className={"cardart " + (large ? "large" : "")}
      style={
        coverUrl
          ? {
              backgroundImage:
                "linear-gradient(0deg,rgba(10,20,17,.65),transparent 65%),url(" +
                JSON.stringify(coverUrl) +
                ")",
            }
          : undefined
      }
    >
      {!coverUrl && <Layers3 size={large ? 52 : 32} />}
      <span>
        {pool.category}
        {pool.fictional ? " · Demo" : ""}
      </span>
    </div>
  );
}
function ActivityList({
  records,
  pools,
  error,
}: {
  records: ActivityRecord[];
  pools: Pool[];
  error: string;
}) {
  if (error || !records.length)
    return <Empty text={error || "No lifecycle events found."} />;
  return (
    <section className="panel activitylist">
      {records.map((r) => (
        <div key={r.hash + ":" + r.index}>
          <Activity size={18} />
          <span>
            <strong>{r.kind}</strong>
            <small>
              {pools.find(
                (p) => p.address.toLowerCase() === r.pool.toLowerCase(),
              )?.name ?? short(r.pool)}
            </small>
          </span>
          {(() => {
            const pool = pools.find(
              (p) => p.address.toLowerCase() === r.pool.toLowerCase(),
            );
            const explorer = chains.find((c) => c.id === pool?.chainId)
              ?.blockExplorers?.default.url;
            return explorer ? (
              <a
                className="textlink"
                href={explorer + "/tx/" + r.hash}
                target="_blank"
                rel="noreferrer"
              >
                <code>{short(r.hash)}</code>
              </a>
            ) : (
              <button
                aria-label={"Copy transaction " + r.hash}
                onClick={() => void navigator.clipboard.writeText(r.hash)}
              >
                <code>{short(r.hash)}</code>
              </button>
            );
          })()}
          <span>Block {String(r.block)}</span>
        </div>
      ))}
    </section>
  );
}
function MyPools({
  pools,
  records,
  wallet,
  transact,
}: {
  pools: Pool[];
  records: ActivityRecord[];
  wallet: Address;
  transact: Tx;
}) {
  const created = pools.filter(
    (p) => p.creator.toLowerCase() === wallet.toLowerCase(),
  );
  const benefiting = pools.filter(
    (p) => p.beneficiary.toLowerCase() === wallet.toLowerCase(),
  );
  function section(title: string, items: Pool[], beneficiary: boolean) {
    return (
      <section>
        <div className="sectionhead">
          <h2>{title}</h2>
        </div>
        {items.length ? (
          <div className="panel activitylist">
            {items.map((p) => {
              const contributions = records.filter(
                (r) =>
                  r.kind === "Contributed" &&
                  r.pool.toLowerCase() === p.address.toLowerCase(),
              );
              const symbol = poolSymbol(p);
              return (
                <div key={p.address}>
                  <span>
                    <Link
                      className="textlink"
                      href={"/pools/" + p.chainId + "/" + p.address}
                    >
                      {p.name}
                    </Link>
                    <small>
                      {poolAmount(p.accepted, p)} / {poolAmount(p.target, p)}{" "}
                      {symbol} · {contributions.length} contributions
                    </small>
                    <small>
                      Released · {poolAmount(p.released, p)} {symbol}
                    </small>
                    <span className="progress">
                      <i
                        style={{
                          width: Number((p.accepted * 100n) / p.target) + "%",
                        }}
                      />
                    </span>
                  </span>
                  <Status state={p.state} />
                  {beneficiary && p.state === 1 && (
                    <button
                      className="primary"
                      onClick={() => void transact("release", p.address)}
                    >
                      Release to beneficiary
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <Empty
            text={"No " + title.toLowerCase() + " found for this wallet."}
          />
        )}
      </section>
    );
  }
  return (
    <>
      <div className="eyebrow">PERSONAL WORKSPACE</div>
      <h1>My pools</h1>
      <p>
        Creator and beneficiary agreements for <code>{short(wallet)}</code>.
      </p>
      {section("Created pools", created, false)}
      {section("Beneficiary pools", benefiting, true)}
    </>
  );
}
function Personal({
  pools,
  records,
  wallet,
  balances,
  transact,
}: {
  pools: Pool[];
  records: ActivityRecord[];
  wallet: Address;
  balances: Record<string, bigint>;
  transact: Tx;
}) {
  const mine = records.filter(
    (r) => r.account?.toLowerCase() === wallet.toLowerCase(),
  );
  const contributions = mine.filter((r) => r.kind === "Contributed");
  const relevant = pools.filter(
    (p) =>
      (balances[p.address] ?? 0n) > 0n ||
      contributions.some(
        (r) => r.pool.toLowerCase() === p.address.toLowerCase(),
      ),
  );
  const claimable = relevant.filter(
    (p) => p.state === 2 && (balances[p.address] ?? 0n) > 0n,
  );
  return (
    <>
      <div className="eyebrow">PERSONAL WORKSPACE</div>
      <h1>My contributions</h1>
      <p>
        Wallet <code>{short(wallet)}</code>
      </p>
      <div className="metrics">
        <article className="metric">
          <span>Contribution transactions</span>
          <strong>{contributions.length}</strong>
        </article>
        <article className="metric">
          <span>Claimable pools</span>
          <strong>{claimable.length}</strong>
        </article>
        <article className="metric">
          <span>Refunds claimed</span>
          <strong>
            {mine.filter((r) => r.kind === "RefundClaimed").length}
          </strong>
        </article>
      </div>
      <div className="sectionhead">
        <h2>Contribution totals</h2>
      </div>
      {[...new Set(relevant.map((p) => p.asset))].map((asset) => {
        const group = relevant.filter((p) => p.asset === asset);
        const ids = new Set(group.map((p) => p.address.toLowerCase()));
        const sum = (kind: string, state?: number) =>
          mine
            .filter(
              (r) =>
                r.kind === kind &&
                ids.has(r.pool.toLowerCase()) &&
                (state === undefined ||
                  group.some(
                    (p) =>
                      p.address.toLowerCase() === r.pool.toLowerCase() &&
                      p.state === state,
                  )),
            )
            .reduce((n, r) => n + (r.amount ?? 0n), 0n);
        const refundable = group
          .filter((p) => p.state === 2)
          .reduce((n, p) => n + (balances[p.address] ?? 0n), 0n);
        const successful = mine
          .filter(
            (r) =>
              r.kind === "Contributed" &&
              group.some(
                (p) =>
                  p.address.toLowerCase() === r.pool.toLowerCase() &&
                  (p.state === 1 || p.state === 3),
              ),
          )
          .reduce((n, r) => n + (r.amount ?? 0n), 0n);
        return (
          <section className="panel" key={asset}>
            <h3>{poolSymbol(group[0])}</h3>
            <p>
              Historical contributions ·{" "}
              {poolAmount(sum("Contributed"), group[0])}
            </p>
            <p>Active pools · {poolAmount(sum("Contributed", 0), group[0])}</p>
            <p>Successful pools · {poolAmount(successful, group[0])}</p>
            <p>Claimable refunds · {poolAmount(refundable, group[0])}</p>
            <p>
              Previously refunded · {poolAmount(sum("RefundClaimed"), group[0])}
            </p>
          </section>
        );
      })}
      <div className="sectionhead">
        <h2>Your pools</h2>
      </div>
      {relevant.length ? (
        <section className="panel activitylist">
          {relevant.map((p) => (
            <div key={p.address}>
              <span>
                <Link
                  className="textlink"
                  href={"/pools/" + p.chainId + "/" + p.address}
                >
                  {p.name}
                </Link>
                <small>
                  {poolAmount(balances[p.address] ?? 0n, p)} {poolSymbol(p)}{" "}
                  recorded
                </small>
              </span>
              <Status state={p.state} />
              <span>
                <small>Deadline</small>
                {new Date(Number(p.deadline) * 1000).toLocaleDateString()}
              </span>
              <span>
                <small>Transaction</small>
                <code>
                  {short(
                    contributions.find(
                      (r) => r.pool.toLowerCase() === p.address.toLowerCase(),
                    )?.hash ?? "",
                  )}
                </code>
              </span>
              {claimable.includes(p) && (
                <button
                  className="primary"
                  onClick={() => void transact("claimRefund", p.address)}
                >
                  Claim refund
                </button>
              )}
            </div>
          ))}
        </section>
      ) : (
        <Empty text="No contributions found for this wallet." />
      )}
      <div className="sectionhead">
        <h2>Transaction history</h2>
      </div>
      <ActivityList records={mine} pools={pools} error="" />
    </>
  );
}
function PoolTable({ pools }: { pools: Pool[] }) {
  if (!pools.length) return <Empty text="No matching pools." />;
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            <th>Public good</th>
            <th>Status</th>
            <th>Funding</th>
            <th>Deadline</th>
          </tr>
        </thead>
        <tbody>
          {pools.map((p) => (
            <tr key={p.address}>
              <td>
                <Link
                  className="textlink"
                  href={"/pools/" + p.chainId + "/" + p.address}
                >
                  {p.name}
                </Link>
              </td>
              <td>
                <Status state={p.state} />
              </td>
              <td>
                {poolAmount(p.accepted, p)} / {poolAmount(p.target, p)}{" "}
                {poolSymbol(p)}
              </td>
              <td>
                {new Date(Number(p.deadline) * 1000).toLocaleDateString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Analytics({
  pools,
  records,
  network,
  chainId,
}: {
  pools: Pool[];
  records: ActivityRecord[];
  network: string;
  chainId: number;
}) {
  const [range, setRange] = useState("All time"),
    [asset, setAsset] = useState<string>(zero);
  const [now] = useState(() => Date.now());
  const cutoff =
    range === "Last 30 days"
      ? now / 1000 - 30 * 86400
      : range === "Last 90 days"
        ? now / 1000 - 90 * 86400
        : 0;
  const selected = pools.filter((p) => Number(p.createdAt) >= cutoff);
  const assets = assetsFor(chainId);
  const selectedInfo =
    assets.find((a) => a.address.toLowerCase() === asset.toLowerCase()) ??
    assets[0];
  const selectedAsset = selectedInfo.address;
  const assetLabel = selectedInfo.symbol;
  const group = selected.filter(
    (p) => p.asset.toLowerCase() === selectedAsset.toLowerCase(),
  );
  const ids = new Set(group.map((p) => p.address.toLowerCase()));
  const contributions = records.filter(
    (r) => r.kind === "Contributed" && ids.has(r.pool.toLowerCase()),
  );
  const funded = group.filter((p) => p.state === 1 || p.state === 3);
  const expired = group.filter((p) => p.state === 2);
  const durations = funded
    .map((p) => Number(p.fundedAt - p.createdAt))
    .sort((a, b) => a - b);
  const median = durations.length
    ? (durations[Math.floor((durations.length - 1) / 2)] +
        durations[Math.floor(durations.length / 2)]) /
      2
    : 0;
  const categories = [...new Set(group.map((p) => p.category))].map(
    (category) => ({
      category,
      total: group
        .filter((p) => p.category === category)
        .reduce((n, p) => n + p.accepted, 0n),
    }),
  );
  const chart = categories.map((c) => ({
    category: c.category,
    amount: Number(c.total) / 10 ** selectedInfo.decimals,
  }));
  const accepted = group.reduce((n, p) => n + p.accepted, 0n),
    released = group.reduce((n, p) => n + p.released, 0n),
    refunded = group.reduce((n, p) => n + p.refunded, 0n);
  const trends = [
    ...new Set(
      selected.map((p) =>
        new Date(Number(p.createdAt) * 1000).toISOString().slice(0, 7),
      ),
    ),
  ]
    .sort()
    .map((month) => ({
      month,
      count: selected.filter((p) =>
        new Date(Number(p.createdAt) * 1000).toISOString().startsWith(month),
      ).length,
    }));
  const unit = 10n ** BigInt(selectedInfo.decimals);
  const sizes = [
    { label: "Under 0.1", min: 0n, max: unit / 10n },
    { label: "0.1 to under 1", min: unit / 10n, max: unit },
    { label: "1 to under 10", min: unit, max: unit * 10n },
    { label: "10 or more", min: unit * 10n, max: undefined },
  ].map((bucket) => ({
    label: bucket.label,
    count: contributions.filter(
      (r) =>
        r.amount !== undefined &&
        r.amount >= bucket.min &&
        (bucket.max === undefined || r.amount < bucket.max),
    ).length,
  }));
  const configured = chains.filter((c) => factoryFor(c.id));
  const comparisons = useQuery({
    queryKey: ["network-comparison", configured.map((c) => c.id).join(",")],
    queryFn: async () =>
      Promise.all(
        configured.map(async (c) => ({
          name: c.name,
          pools: await loadPools(c, factoryFor(c.id)),
        })),
      ),
    staleTime: 60000,
  });
  function exportCsv() {
    const rows = [
      [
        "pool",
        "category",
        "asset",
        "accepted_raw",
        "released_raw",
        "refunded_raw",
        "state",
      ],
      ...group.map((p) => [
        p.address,
        p.category,
        p.asset,
        String(p.accepted),
        String(p.released),
        String(p.refunded),
        states[p.state],
      ]),
    ];
    const csv = rows
      .map((row) =>
        row.map((v) => '"' + v.replaceAll('"', '""') + '"').join(","),
      )
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "assurance-analytics.csv";
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <div className="pagehead">
        <div>
          <div className="eyebrow">NETWORK WORKSPACE</div>
          <h1>Protocol analytics</h1>
          <p>Funding and settlement on {network}.</p>
        </div>
        <button onClick={exportCsv}>Export CSV</button>
      </div>
      <div className="filters">
        <select
          aria-label="Time range"
          value={range}
          onChange={(e) => setRange(e.target.value)}
        >
          {["All time", "Last 30 days", "Last 90 days"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          aria-label="Asset"
          value={asset}
          onChange={(e) => setAsset(e.target.value)}
        >
          {assets.map((a) => (
            <option key={a.address} value={a.address}>
              {a.symbol}
            </option>
          ))}
        </select>
      </div>
      <div className="metrics">
        {[
          ["Accepted", amount(accepted, selectedAsset, selectedInfo.decimals)],
          ["Released", amount(released, selectedAsset, selectedInfo.decimals)],
          ["Refunded", amount(refunded, selectedAsset, selectedInfo.decimals)],
          [
            "Success rate",
            funded.length + expired.length
              ? Math.round(
                  (100 * funded.length) / (funded.length + expired.length),
                ) + "%"
              : "—",
          ],
        ].map(([label, value]) => (
          <article className="metric" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>
              {label === "Success rate" ? "Settled outcomes" : assetLabel}
            </small>
          </article>
        ))}
      </div>
      <div className="sectionhead">
        <h2>Funding by category</h2>
      </div>
      <section className="panel">
        <div style={{ height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart}>
              <CartesianGrid stroke="#526276" strokeDasharray="3 3" />
              <XAxis
                dataKey="category"
                tick={{ fill: "#8290a3", fontSize: 11 }}
              />
              <YAxis tick={{ fill: "#8290a3", fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="amount" fill="#4fd1a1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <table>
          <thead>
            <tr>
              <th>Category</th>
              <th>Accepted {assetLabel}</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((c) => (
              <tr key={c.category}>
                <td>{c.category}</td>
                <td>{amount(c.total, selectedAsset, selectedInfo.decimals)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="sectionhead">
        <h2>Pool creation trends</h2>
      </div>
      <section className="panel">
        <p>New pools by UTC month in the selected range.</p>
        <table>
          <thead>
            <tr>
              <th>Month</th>
              <th>Pools</th>
            </tr>
          </thead>
          <tbody>
            {trends.map((t) => (
              <tr key={t.month}>
                <td>{t.month}</td>
                <td>{t.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!trends.length && <p>No pools in this range.</p>}
      </section>
      <div className="sectionhead">
        <h2>Contribution size distribution</h2>
      </div>
      <section className="panel">
        <div style={{ height: 200 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sizes}>
              <CartesianGrid stroke="#526276" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fill: "#8290a3", fontSize: 11 }} />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "#8290a3", fontSize: 11 }}
              />
              <Tooltip />
              <Bar dataKey="count" fill="#4fd1a1" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <table>
          <thead>
            <tr>
              <th>Size ({assetLabel})</th>
              <th>Transactions</th>
            </tr>
          </thead>
          <tbody>
            {sizes.map((b) => (
              <tr key={b.label}>
                <td>{b.label}</td>
                <td>{b.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="sectionhead">
        <h2>Settlement and refunds</h2>
      </div>
      <section className="panel">
        <p>
          Accepted · {amount(accepted, selectedAsset, selectedInfo.decimals)}{" "}
          {asset}
        </p>
        <p>
          Released · {amount(released, selectedAsset, selectedInfo.decimals)}{" "}
          {asset}
        </p>
        <p>
          Refunded · {amount(refunded, selectedAsset, selectedInfo.decimals)}{" "}
          {asset}
        </p>
        <p>
          Refund share of accepted ·{" "}
          {accepted
            ? (Number((refunded * 10000n) / accepted) / 100).toFixed(2) + "%"
            : "—"}
        </p>
      </section>
      <div className="sectionhead">
        <h2>Network comparison</h2>
      </div>
      <section className="panel">
        {comparisons.isError ? (
          <p>Network comparison could not be retrieved.</p>
        ) : comparisons.isPending ? (
          <p>Loading configured networks…</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Network</th>
                <th>Pools</th>
                <th>Funded</th>
              </tr>
            </thead>
            <tbody>
              {comparisons.data.map((c) => (
                <tr key={c.name}>
                  <td>{c.name}</td>
                  <td>{c.pools.length}</td>
                  <td>
                    {
                      c.pools.filter((p) => p.state === 1 || p.state === 3)
                        .length
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p>Only networks with configured deployments are included.</p>
      </section>
      <div className="sectionhead">
        <h2>Methodology</h2>
      </div>
      <section className="panel">
        <p>
          Ranges select pools by creation time. Amounts are cumulative on-chain
          values for the selected asset. Success rate excludes active pools.
        </p>
        <p>
          Median time to funding ·{" "}
          {durations.length
            ? Math.round((median / 3600) * 10) / 10 + " hours"
            : "No funded pools"}
        </p>
        <p>Contribution transactions · {contributions.length}</p>
        <p>
          Networks and assets are reported separately. CSV amounts use raw
          integer units.
        </p>
      </section>
    </>
  );
}
