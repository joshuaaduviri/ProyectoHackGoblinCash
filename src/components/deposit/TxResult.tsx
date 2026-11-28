'use client';

import type { SplitResult } from '@/hooks/useSplitDeposit';
import { explorerAddressUrl, shortAddress } from '@/lib/solana/explorer';
import { formatSol } from '@/lib/solana/split';

export function TxResult({ result }: { result: SplitResult }) {
  return (
    <div className="space-y-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-emerald-950">
      <p className="text-lg font-semibold">✅ Depósito verificado en Devnet</p>
      <ul className="space-y-1 text-sm">
        <li>
          Total: <b>{formatSol(result.totalLamports)} SOL</b>
        </li>
        <li>
          #1 {result.spendingAddress === result.payer ? 'Cuenta principal (tu wallet)' : 'Otra billetera'} (
          {100 - result.percent}%): <b>{formatSol(result.spentLamports)} SOL</b> →{' '}
          <code>{shortAddress(result.spendingAddress)}</code>
        </li>
        <li>
          #2 Ahorro al Chanchito ({result.percent}%): <b>{formatSol(result.savedLamports)} SOL</b> →{' '}
          <code>{shortAddress(result.vault)}</code>
        </li>
        <li className="break-all">
          Firma: <code>{result.signature}</code>
        </li>
      </ul>
      <div className="flex flex-wrap gap-2">
        <a
          href={result.explorerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800"
        >
          Ver transacción en Solana Explorer
        </a>
        <a
          href={explorerAddressUrl(result.vault)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg border border-emerald-700 px-3 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
        >
          Ver el chanchito en Explorer
        </a>
      </div>
    </div>
  );
}
