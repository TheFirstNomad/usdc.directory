/** Native USDC (or the chain's canonical USDC) per supported EVM chain. */
export interface EvmUsdcConfig {
  address: `0x${string}`;
  decimals: number;
}

export const EVM_USDC: Record<number, EvmUsdcConfig> = {
  5042: { address: "0x3600000000000000000000000000000000000000", decimals: 6 },
  8453: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
  1: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
  42161: { address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
  10: { address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6 },
  137: { address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
  43114: { address: "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E", decimals: 6 },
  56: { address: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", decimals: 18 },
  59144: { address: "0x176211869cA2b568f2A7D4EE941E073a821EE1ff", decimals: 6 },
};

export const CHAIN_ID_TO_KEY: Record<number, string> = {
  5042: "arc", 8453: "base", 1: "ethereum", 42161: "arbitrum",
  10: "optimism", 137: "polygon", 43114: "avalanche", 56: "bnb", 59144: "linea",
};

export const CHAIN_NAMES: Record<number, string> = {
  5042: "Arc", 8453: "Base", 1: "Ethereum", 42161: "Arbitrum",
  10: "Optimism", 137: "Polygon", 43114: "Avalanche", 56: "BNB Chain", 59144: "Linea",
};

export const SUPPORTED_CHAIN_IDS = new Set(Object.keys(EVM_USDC).map(Number));

export function getChainName(id: number): string {
  return CHAIN_NAMES[id] ?? `Chain ${id}`;
}
