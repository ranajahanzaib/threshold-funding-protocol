import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([
    ".next/**",
    ".open-next/**",
    ".wrangler/**",
    "test-results/**",
    "cloudflare-env.d.ts",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // The application uses effects to synchronize browser wallet and theme state.
      "react-hooks/set-state-in-effect": "off",
    },
  },
]);
