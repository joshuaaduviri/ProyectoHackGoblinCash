'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Address } from '@solana/kit';
import type { DepositRecord, SavePercent } from '@/lib/types';
import { isUncertain, SplitError, toSplitError } from '@/lib/solana/errors';
import { explorerTxUrl } from '@/lib/solana/explorer';
import { prepareSplitDeposit, sendPreparedSplit } from '@/lib/solana/split';
import { findRecentSplitTx, verifySplitTx } from '@/lib/solana/verify';
import { notifyVaultChanged } from './useVault';

/** firmando = validando + popup de Phantom + envío/confirmación · confirmando = verificación on-chain */
export type SplitStatus = 'idle' | 'firmando' | 'confirmando' | 'verificado' | 'error';

export interface SplitResult {
  signature: string;
  payer: Address; // cuenta principal (wallet conectada)
  vault: Address;
  spendingAddress: Address;
  totalLamports: bigint;
  savedLamports: bigint;
  spentLamports: bigint;
  percent: SavePercent;
  explorerUrl: string;
  deposit: DepositRecord;
}

export function useSplitDeposit(options: {
  /** null/vacío = el resto vuelve a la cuenta principal (wallet conectada). Otra dirección es opcional. */
  spendingAddress: string | null;
  /** Paso 2: aquí B despacha DEPOSIT_CONFIRMED (puede reescribir `at` con el reloj virtual). */
  onConfirmed?: (deposit: DepositRecord) => void;
}) {
  const [status, setStatus] = useState<SplitStatus>('idle');
  const [result, setResult] = useState<SplitResult | null>(null);
  const [error, setError] = useState<SplitError | null>(null);
  const busy = useRef(false);
  const opts = useRef(options);
  useEffect(() => {
    opts.current = options;
  });

  const send = useCallback(async (amountSol: string, percent: SavePercent) => {
    if (busy.current) return; // evita doble depósito por doble clic
    busy.current = true;
    setStatus('firmando');
    setError(null);
    setResult(null);
    try {
      const prepared = await prepareSplitDeposit({ amountSol, percent, spendingAddress: opts.current.spendingAddress });
      const startedAt = Math.floor(Date.now() / 1000);

      let signature: string;
      try {
        signature = await sendPreparedSplit(prepared);
      } catch (e) {
        const err = toSplitError(e);
        if (!isUncertain(err)) throw err;
        // Pudo haber llegado: buscarla antes de dejar reintentar.
        setStatus('confirmando');
        const found = await findRecentSplitTx(prepared, startedAt);
        if (!found)
          throw new SplitError('EXPIRED', `${err.message} No encontramos la transacción en Devnet; puedes reintentar.`, { cause: e });
        signature = found;
      }

      setStatus('confirmando');
      const v = await verifySplitTx(signature, prepared);
      if (!v.ok) throw new SplitError('VERIFY_FAILED', `No se pudo verificar: ${v.reason}`);

      const deposit: DepositRecord = {
        signature,
        at: Date.now(),
        totalLamports: prepared.total.toString(),
        savedLamports: prepared.saved.toString(),
        spentLamports: prepared.spent.toString(),
        percent,
        spendingAddress: prepared.spendingAddress,
        verified: true,
      };
      setResult({
        signature,
        payer: prepared.payer,
        vault: prepared.vault,
        spendingAddress: prepared.spendingAddress,
        totalLamports: prepared.total,
        savedLamports: prepared.saved,
        spentLamports: prepared.spent,
        percent,
        explorerUrl: explorerTxUrl(signature),
        deposit,
      });
      setStatus('verificado');
      notifyVaultChanged();
      opts.current.onConfirmed?.(deposit);
    } catch (e) {
      console.error('[goblincash] depósito dividido', e);
      setError(toSplitError(e));
      setStatus('error');
    } finally {
      busy.current = false;
    }
  }, []);

  const reset = useCallback(() => {
    setStatus('idle');
    setError(null);
    setResult(null);
  }, []);

  return { status, result, error, send, reset };
}
