import { useCallback } from "react";
import { useChainId, useConfig, useSendTransaction, useSwitchChain } from "wagmi";
import { waitForTransactionReceipt } from "wagmi/actions";
import { encodeFunctionData, parseAbi, parseUnits } from "viem";
import { EVM_USDC } from "@/lib/evmUsdc";
import { EVM_TREASURY } from "@/lib/multichainPayments";

/** The transfer was mined but failed on-chain: no USDC moved. */
export class TransactionRevertedError extends Error {
  constructor(readonly hash: string) {
    super("The payment transaction failed on-chain, so no USDC was sent. You can try again.");
    this.name = "TransactionRevertedError";
  }
}

const ERC20_TRANSFER_ABI = parseAbi(["function transfer(address to, uint256 amount) returns (bool)"]);

export interface UsdcTransferArgs {
  /** Connected EVM account that signs the transfer. */
  account: string;
  /** Chain to pay on. The wallet is asked to switch first if needed. */
  chainId: number;
  /** Amount in USDC as a plain decimal string, e.g. "25". */
  amountUsdc: string;
  /**
   * Called the moment the wallet has broadcast the transaction, before waiting for confirmation.
   * Callers store the hash here so a slow or failed confirmation wait can never hide a payment.
   */
  onBroadcast?: (hash: `0x${string}`) => void;
}

/**
 * Plain ERC-20 `transfer(treasury, amount)` of USDC, confirmed on-chain.
 * No approvals, no third-party SDK, no global fetch patching.
 */
export function useUsdcTransfer() {
  const config = useConfig();
  const walletChainId = useChainId();
  const { sendTransactionAsync } = useSendTransaction();
  const { switchChainAsync } = useSwitchChain();

  return useCallback(
    async ({ account, chainId, amountUsdc, onBroadcast }: UsdcTransferArgs): Promise<`0x${string}`> => {
      const usdc = EVM_USDC[chainId];
      if (!usdc) throw new Error(`USDC is not configured for chain ${chainId}`);
      if (walletChainId !== chainId) await switchChainAsync({ chainId });

      const data = encodeFunctionData({
        abi: ERC20_TRANSFER_ABI,
        functionName: "transfer",
        args: [EVM_TREASURY as `0x${string}`, parseUnits(amountUsdc, usdc.decimals)],
      });
      const hash = await sendTransactionAsync({
        to: usdc.address,
        data,
        account: account as `0x${string}`,
        chainId,
        value: 0n,
      } as Parameters<typeof sendTransactionAsync>[0]);
      onBroadcast?.(hash);
      // Once broadcast, money may already have moved. A slow or failing confirmation wait must not turn
      // into "payment failed": return the hash and let the server verify it (it retries until the chain shows it).
      try {
        const receipt = await waitForTransactionReceipt(config, { hash, chainId } as Parameters<typeof waitForTransactionReceipt>[1]);
        if ((receipt as { status?: string }).status === "reverted") throw new TransactionRevertedError(hash);
      } catch (e) {
        if (e instanceof TransactionRevertedError) throw e;
        console.warn("Could not confirm the payment yet; continuing with the broadcast transaction", e);
      }
      return hash;
    },
    [config, walletChainId, sendTransactionAsync, switchChainAsync],
  );
}
