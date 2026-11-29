'use client';

import { UNLOCK_COST } from '@/lib/config';
import { potRemainingMs, toBig } from '@/lib/game/rules';
import { formatSol } from '@/lib/solana/split';
import type { GameSave } from '@/lib/types';

function formatRemaining(ms: number) {
  const h = Math.ceil(ms / 3_600_000);
  const d = Math.floor(h / 24);
  const rest = h % 24;
  if (d > 0) return `${d} día${d === 1 ? '' : 's'}${rest ? ` y ${rest} h` : ''}`;
  return `${h} h`;
}

export function GoldPot(props: {
  pot: GameSave['pot'];
  coins: number;
  now: number;
  onRedeem: () => void;
  /** Opcional: rescate pagando una penalización (1 % del monto bloqueado). Si no se pasa, el botón no aparece. */
  onRedeemFee?: () => void;
  feeLamports?: bigint;
  feeBusy?: boolean;
}) {
  const locked = props.pot.status === 'LOCKED';
  const amount = toBig(props.pot.lockedLamports);
  const remaining = potRemainingMs({ pot: props.pot }, props.now);
  const enough = props.coins >= UNLOCK_COST;
  const feeOption = Boolean(props.onRedeemFee);
  const fee = props.feeLamports ?? amount / 100n; // 1 %

  return (
    <section
      className={`rounded-3xl p-5 shadow-sm ring-1 ${locked ? 'bg-amber-50 ring-amber-200' : 'bg-white ring-zinc-100'}`}
    >
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/olla.svg" alt="" className={`h-20 w-auto ${locked ? '' : 'opacity-50 grayscale'}`} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-amber-800">Olla de Oro {locked ? '🔒' : ''}</p>
          {locked ? (
            <>
              <p className="text-2xl font-bold text-zinc-900">{formatSol(amount)} SOL</p>
              <p className="text-sm text-zinc-600">
                Secuestrado por los duendes · se libera solo en <b>{formatRemaining(remaining)}</b>
              </p>
            </>
          ) : (
            <p className="text-sm text-zinc-600">Vacía. Si los duendes llegan al día 30, aquí terminará tu ahorro.</p>
          )}
        </div>
      </div>

      {locked && (
        <div className="mt-4 space-y-2">
          <button
            type="button"
            onClick={props.onRedeem}
            disabled={!enough}
            className="w-full rounded-2xl bg-amber-500 py-3 font-semibold text-white hover:bg-amber-600 disabled:cursor-not-allowed disabled:bg-amber-200"
          >
            Rescatar con monedas · 🪙 {UNLOCK_COST}
          </button>
          {!enough && (
            <p className="text-center text-xs text-amber-800">
              Te faltan {UNLOCK_COST - props.coins} monedas. Espanta duendes o deposita para ganar más.
            </p>
          )}

          {feeOption && (
            <>
              <p className="text-center text-xs text-amber-800">o</p>
              <button
                type="button"
                onClick={props.onRedeemFee}
                disabled={props.feeBusy}
                className="w-full rounded-2xl border-2 border-amber-500 py-3 font-semibold text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {props.feeBusy ? 'Procesando…' : `Pagar penalización del 1% (${formatSol(fee)} SOL)`}
              </button>
            </>
          )}

          <p className="text-center text-xs text-amber-800">
            Vuelve al Chanchito y la escena regresa a Día 0. Tienes 🪙 {props.coins}.
          </p>
          <p className="text-center text-xs text-zinc-500">
            Los SOL nunca salen de tu bóveda: el bloqueo solo desactiva el retiro en la app.
          </p>
        </div>
      )}
    </section>
  );
}
