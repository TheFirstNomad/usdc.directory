import { useCallback } from "react";
import { useChainId, useConfig, useSendTransaction, useSwitchChain } from "wagmi";
import { waitForTransactionReceipt } from "wagmi/actions";
import { encodeFunctionData, parseAbi, parseUnits } from "viem";
import { EVM_USDC } from "@/lib/evmUsdc";
import { EVM_TREASURY } from "@/lib/multichainPayments";

const ERC20_TRANSFER_ABI = parseAbi(["function transfer(address to, uint256 amount) returns (bool)"]);

export interface UsdcTransferArgs {
  /** Connected EVM account that signs the transfer. */
  account: string;
  /** Chain to pay on. The wallet is asked to switch first if needed. */
  chainId: number;
  /** Amount in USDC as a plain decimal string, e.g. "25". */
  amountUsdc: string;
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
    async ({ account, chainId, amountUsdc }: UsdcTransferArgs): Promise<`0x${string}`> => {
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
      await waitForTransactionReceipt(config, { hash, chainId } as Parameters<typeof waitForTransactionReceipt>[1]);
      return hash;
    },
    [config, walletChainId, sendTransactionAsync, switchChainAsync],
  );
}
