import { createClient } from '@solana/kit';
import { solanaRpc } from '@solana/kit-plugin-rpc';
import { walletSigner } from '@solana/kit-plugin-wallet';
import { CHAIN, RPC_URL } from '@/lib/config';

// Un solo cliente para toda la app. walletSigner es seguro en SSR: en el servidor queda en 'pending'.
// version 0 + sin estimación: la tx lleva SOLO las 2 transferencias (sin Compute Budget),
// Phantom la firma sin problema y getTransaction(maxSupportedTransactionVersion: 0) la lee.
export const client = createClient()
  .use(walletSigner({ chain: CHAIN, storageKey: 'goblincash:wallet' }))
  .use(
    solanaRpc({
      rpcUrl: RPC_URL,
      transactionConfig: { version: 0, estimateResourceLimits: false },
    }),
  );

export type AppClient = typeof client;
