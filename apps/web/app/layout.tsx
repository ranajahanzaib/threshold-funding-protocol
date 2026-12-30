import "@fontsource-variable/inter";
import type { Metadata } from "next";
import { QueryProvider } from "../components/query-provider";
import "./style.css";
export const metadata: Metadata = {
  title: "Assurance — Fund what matters",
  description: "Trust-minimized public goods funding on testnet.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
