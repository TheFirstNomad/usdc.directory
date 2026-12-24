import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { SolanaAdapter } from "@reown/appkit-adapter-solana/react";
import { createAppKit } from "@reown/appkit/react";
import { type AppKitNetwork } from "@reown/appkit/networks";
import {
  base,
  mainnet,
  arbitrum,
  optimism,
  polygon,
  avalanche,
  bsc,
  linea,
  solana,
} from "@reown/appkit/networks";
import { type ReactNode } from "react";
import { CANONICAL_ORIGIN } from "@/lib/canonical";
import { WALLET_PROJECT_ID } from "@/lib/walletConfig";

const projectId = WALLET_PROJECT_ID;

// Arc Mainnet — custom chain (USDC is the native gas token)
const arcMainnet = {
  id: 5042,
  name: "Arc",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.mainnet.arc.io"] } },
  blockExplorers: {
    default: { name: "Arc Explorer", url: "https://explorer.arc.io" },
  },
  testnet: false,
} as const;

// Arc is listed first — it becomes the default chain in the wallet modal
// Mutable tuple so AppKit's createAppKit accepts it directly.
const networks = [
  arcMainnet,
  base,
  mainnet,
  arbitrum,
  optimism,
  polygon,
  avalanche,
  bsc,
  linea,
] as unknown as [AppKitNetwork, ...AppKitNetwork[]];

const wagmiAdapter = new WagmiAdapter({
  projectId,
  networks,
});

// Solana mainnet — Phantom, Solflare, Backpack for 1-click USDC listing payments
const solanaAdapter = new SolanaAdapter();

createAppKit({
  // The adapters' published types disagree with AppKit's own option type under strict
  // optional-property checking; they are the adapters AppKit documents for this option.
  adapters: [wagmiAdapter, solanaAdapter] as unknown as NonNullable<Parameters<typeof createAppKit>[0]["adapters"]>,
  networks: [...networks, solana] as [AppKitNetwork, ...AppKitNetwork[]],
  defaultNetwork: arcMainnet as AppKitNetwork,
  projectId,
  metadata: {
    name: "USDC Directory",
    description:
      "Independent directory of merchants and AI agents accepting USDC. Not affiliated with Circle.",
    // Constant on every host: wallets and scanners always see the canonical site identity.
    url: CANONICAL_ORIGIN,
    icons: [`${CANONICAL_ORIGIN}/usdc-logo.png`],
  },
  themeMode: "dark",
  themeVariables: {
    "--w3m-accent": "hsl(210, 79%, 55%)",
    "--w3m-border-radius-master": "2px",
  },
  features: {
    email: false,
    socials: false,
    swaps: false,
    send: false,
    receive: false,
    onramp: false,
    history: false,
  },
});

const queryClient = new QueryClient();

export function Web3Provider({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={wagmiAdapter.wagmiConfig}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}
