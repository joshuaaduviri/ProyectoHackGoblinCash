'use client';

import { useCallback, useEffect, useState } from 'react';
import { address, type Address } from '@solana/kit';
import { useConnectedWallet } from '@solana/kit-plugin-wallet/react';
import { VAULT_POLL_MS } from '@/lib/config';
import { client } from '@/lib/solana/client';
import { deriveVault, getLamports } from '@/lib/solana/vault';

const VAULT_CHANGED = 'goblincash:vault-changed';

/** Avisa a todos los useVault() montados que vuelvan a leer el saldo (tras un depósito). */
export const notifyVaultChanged = () => window.dispatchEvent(new Event(VAULT_CHANGED));

/** Saldo on-chain del chanchito: al conectar, cada 15 s y tras cada depósito. */
export function useVault(): {
  vault: Address | null;
  lamports: bigint | null;
  error: string | null;
  refresh: () => Promise<void>;
} {
  const connected = useConnectedWallet(client);
  const owner = connected?.account.address ?? null;
  const [state, setState] = useState<{ owner: string | null; vault: Address | null; lamports: bigint | null; error: string | null }>(
    { owner: null, vault: null, lamports: null, error: null },
  );

  const refresh = useCallback(async () => {
    if (!owner) return;
    try {
      const vault = await deriveVault(address(owner));
      const lamports = await getLamports(vault);
      setState({ owner, vault, lamports, error: null });
    } catch (e) {
      setState((s) => ({ ...s, owner, error: e instanceof Error ? e.message : 'No se pudo leer el chanchito.' }));
    }
  }, [owner]);

  useEffect(() => {
    if (!owner) return;
    const first = setTimeout(refresh, 0);
    const timer = setInterval(refresh, VAULT_POLL_MS);
    window.addEventListener(VAULT_CHANGED, refresh);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener(VAULT_CHANGED, refresh);
    };
  }, [owner, refresh]);

  // Si cambió la cuenta, no mostrar datos de la anterior.
  const fresh = owner !== null && state.owner === owner;
  return {
    vault: fresh ? state.vault : null,
    lamports: fresh ? state.lamports : null,
    error: fresh ? state.error : null,
    refresh,
  };
}
