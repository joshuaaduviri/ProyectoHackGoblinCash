'use client';

import { useState, type FormEvent } from 'react';
import { useConnectedWallet } from '@solana/kit-plugin-wallet/react';
import { useSplitDeposit } from '@/hooks/useSplitDeposit';
import { DEFAULT_SAVE_PERCENT, FAUCET_URL } from '@/lib/config';
import { client } from '@/lib/solana/client';
import { shortAddress } from '@/lib/solana/explorer';
import { formatSol, solToLamports, splitLamports } from '@/lib/solana/split';
import type { DepositRecord, SavePercent } from '@/lib/types';
import { TxResult } from './TxResult';

const MIN_PERCENT = 1;
const MAX_PERCENT = 50;
const PRESETS = [5, 10, 20, 30, 50];

const clampPercent = (n: number) =>
  Number.isFinite(n) ? Math.min(MAX_PERCENT, Math.max(MIN_PERCENT, Math.round(n))) : MIN_PERCENT;

function preview(amount: string, percent: SavePercent) {
  try {
    const total = solToLamports(amount);
    return total > 0n ? splitLamports(total, percent) : null;
  } catch {
    return null;
  }
}

const STATUS_TEXT: Record<string, string> = {
  firmando: 'Revisa el popup de Phantom: verás 2 transferencias en una sola transacción…',
  confirmando: 'Confirmando y verificando en Devnet…',
};

export function DepositForm(props: {
  defaultPercent?: SavePercent;
  /** Destino opcional del resto. Si no se da, el resto vuelve a la cuenta principal (wallet conectada). */
  defaultSpendingAddress?: string | null;
  onConfirmed?: (deposit: DepositRecord) => void;
}) {
  const connected = useConnectedWallet(client);
  const mainAccount = connected?.account.address ?? null;
  const [amount, setAmount] = useState('0.5');
  const [percent, setPercent] = useState<SavePercent>(clampPercent(props.defaultPercent ?? DEFAULT_SAVE_PERCENT));
  const [useOther, setUseOther] = useState(Boolean(props.defaultSpendingAddress));
  const [other, setOther] = useState(props.defaultSpendingAddress ?? '');
  const { status, result, error, send, reset } = useSplitDeposit({
    spendingAddress: useOther ? other : null, // null = cuenta principal
    onConfirmed: props.onConfirmed,
  });

  const busy = status === 'firmando' || status === 'confirmando';
  const split = preview(amount, percent);
  const restLabel = useOther ? 'Otra billetera' : 'Cuenta principal (tu wallet)';
  const restAddress = useOther ? other.trim() : mainAccount;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!split) return;
    void send(amount, percent);
  };

  return (
    <div className="space-y-5">
      <form onSubmit={onSubmit} className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div className="space-y-1 rounded-xl bg-zinc-50 p-3 text-sm">
          <p className="font-medium text-zinc-700">Cuenta principal (wallet conectada)</p>
          <p className="font-mono text-zinc-900">
            {mainAccount ? shortAddress(mainAccount, 6) : 'Conecta Phantom para verla'}
          </p>
          <p className="text-zinc-500">Desde aquí sale el ingreso, aquí vuelve lo disponible y esta cuenta firma.</p>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-zinc-700">Ingreso a dividir (SOL de Devnet)</span>
          <input
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={busy}
            className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-lg outline-none focus:border-violet-500"
            placeholder="0.5"
          />
          {amount.trim() !== '' && !split && (
            <span className="text-xs text-red-600">Escribe un monto válido mayor a 0 (por ejemplo 0.5).</span>
          )}
        </label>

        <fieldset className="space-y-2">
          <legend className="flex w-full items-baseline justify-between text-sm font-medium text-zinc-700">
            <span>% de ahorro al Chanchito</span>
            <span className="text-2xl font-bold text-violet-700">{percent}%</span>
          </legend>
          <input
            type="range"
            min={MIN_PERCENT}
            max={MAX_PERCENT}
            step={1}
            value={percent}
            onChange={(e) => setPercent(clampPercent(Number(e.target.value)))}
            disabled={busy}
            aria-label="Porcentaje de ahorro"
            className="w-full accent-violet-600"
          />
          <div className="flex justify-between text-xs text-zinc-500">
            <span>{MIN_PERCENT}%</span>
            <span>{MAX_PERCENT}%</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPercent(p)}
                disabled={busy}
                aria-pressed={percent === p}
                className={`flex-1 rounded-xl border px-3 py-1.5 text-sm font-medium ${
                  percent === p ? 'border-violet-600 bg-violet-600 text-white' : 'border-zinc-300 hover:bg-zinc-50'
                }`}
              >
                {p}%
              </button>
            ))}
          </div>
        </fieldset>

        {split && (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-zinc-50 p-3">
              <p className="text-zinc-500">
                #1 {restLabel} ({100 - percent}%)
              </p>
              <p className="text-lg font-semibold">{formatSol(split.spent)} SOL</p>
              {restAddress && <p className="font-mono text-xs text-zinc-500">{shortAddress(restAddress)}</p>}
            </div>
            <div className="rounded-xl bg-violet-50 p-3">
              <p className="text-violet-700">#2 Ahorro al Chanchito ({percent}%)</p>
              <p className="text-lg font-semibold text-violet-900">{formatSol(split.saved)} SOL</p>
              <p className="text-xs text-violet-600">Cuenta derivada de tu wallet</p>
            </div>
          </div>
        )}

        <details
          open={useOther}
          onToggle={(e) => setUseOther((e.currentTarget as HTMLDetailsElement).open)}
          className="rounded-xl border border-dashed border-zinc-300 p-3 text-sm"
        >
          <summary className="cursor-pointer select-none text-zinc-600">
            Opcional: enviar el resto a otra billetera
          </summary>
          <div className="mt-3 space-y-1.5">
            <input
              value={other}
              onChange={(e) => setOther(e.target.value)}
              disabled={busy || !useOther}
              spellCheck={false}
              autoComplete="off"
              className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 font-mono text-sm outline-none focus:border-violet-500"
              placeholder="Dirección Solana de Devnet"
            />
            <p className="text-zinc-500">Ciérralo para que el resto vuelva a tu cuenta principal.</p>
          </div>
        </details>

        <button
          type="submit"
          disabled={busy || !connected || !split}
          className="w-full rounded-xl bg-violet-600 px-4 py-3 text-lg font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {!connected ? 'Conecta tu wallet primero' : busy ? 'Procesando…' : `Dividir y ahorrar ${percent}%`}
        </button>

        {busy && <p className="text-sm text-zinc-600">{STATUS_TEXT[status]}</p>}
      </form>

      {status === 'error' && error && (
        <div className="space-y-2 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-medium">{error.message}</p>
          {(error.code === 'INSUFFICIENT_FUNDS' || error.code === 'RENT') && (
            <a href={FAUCET_URL} target="_blank" rel="noopener noreferrer" className="underline">
              Pedir SOL de Devnet en faucet.solana.com
            </a>
          )}
          <button type="button" onClick={reset} className="block underline">
            Cerrar
          </button>
        </div>
      )}

      {status === 'verificado' && result && <TxResult result={result} />}
    </div>
  );
}
