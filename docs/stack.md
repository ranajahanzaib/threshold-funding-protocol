# Stack and version choices

The contract toolchain uses Solidity 0.8.39, Foundry 1.11.0, forge-std 1.18.0, OpenZeppelin Contracts 5.6.1 and Slither 0.11.6. Foundry configuration, vendored forge-std and CI pin these versions. Anvil provides the local chain. Deployment is restricted to Sepolia and Base Sepolia.

The web application uses Next.js 16.5.3 with App Router, React 19.3.1, strict TypeScript, pnpm 12.31.0, Tailwind CSS 4.3.5, the shadcn/ui New York button and Radix dialog primitives. The button includes a project-specific styling variant. The application uses viem 2.58.14, wagmi 3.7.12, TanStack Query 5.108.9, React Hook Form, Zod, Recharts and Lucide. Cloudflare Workers uses the OpenNext adapter.

The lockfile records the resolved JavaScript dependency graph. TypeScript is pinned to 5.9.3 because the Next.js ESLint configuration and its TypeScript parser declare support below TypeScript 6.1 and 6 respectively. This version also satisfies wagmi's minimum. The app uses the webpack build mode for compatibility with the OpenNext adapter.

Workspace overrides pin selected transitive dependencies to patched releases. CI runs ESLint, TypeScript, Vitest with React Testing Library, Playwright, axe, Foundry, Slither, ABI checks, builds and dependency auditing. Passing checks do not replace an independent security audit.
