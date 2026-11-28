'use client';

import { piggyStage, toBig } from '@/lib/game/rules';
import { explorerAddressUrl, shortAddress } from '@/lib/solana/explorer';
import { formatSol } from '@/lib/solana/split';
import type { LamportsStr } from '@/lib/types';

const STAGE_TEXT = ['Vacío: ¡dale de comer!', 'Empezando a llenarse', 'Va creciendo', 'Casi en la meta', '¡Meta cumplida!'];

export function Piggy(props: {
  /** Ahorro visible = bóveda − bloqueado en la olla. null = cargando. */
  lamports: bigint | null;
  lockedLamports: LamportsStr;
  goalLamports: LamportsStr;
  vault: string | null;
}) {
  const goal = toBig(props.goalLamports);
  const visible = props.lamports ?? 0n;
  const stage = piggyStage(visible, goal);
  const pct = goal > 0n ? Number((visible * 100n) / goal) : 0;
  const locked = toBig(props.lockedLamports);

  return (
    <section className="rounded-3xl bg-gradient-to-b from-pink-50 to-white p-5 shadow-sm ring-1 ring-pink-100">
      <div className="flex items-start justify-between gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={stage}
          src={`/art/chanchito-${stage}.svg`}
          alt={`Chanchito lleno al ${Math.min(pct, 100)}%`}
          className="gc-pop h-16 w-auto shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-pink-700">Ahorro en tu Chanchito</p>
          <p className="text-3xl font-bold tracking-tight text-zinc-900">
            {props.lamports === null ? '…' : formatSol(visible)} <span className="text-lg font-semibold">SOL</span>
          </p>
          <p className="text-sm text-zinc-500">{STAGE_TEXT[stage]}</p>
        </div>
        {props.vault && (
          <a
            href={explorerAddressUrl(props.vault)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-white px-3 py-1 text-xs font-medium text-pink-700 ring-1 ring-pink-200 hover:bg-pink-50"
          >
            {shortAddress(props.vault)} ↗
          </a>
        )}
      </div>

      <div className="mt-3 space-y-1">
        <div className="h-2.5 overflow-hidden rounded-full bg-pink-100" role="progressbar" aria-valuenow={Math.min(pct, 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gradient-to-r from-pink-400 to-amber-400 transition-all" style={{ width: `${Math.min(pct, 100)}%` }} />
        </div>
        <p className="flex justify-between text-xs text-zinc-500">
          <span>{Math.min(pct, 100)}% de la meta</span>
          <span>Meta: {formatSol(goal)} SOL</span>
        </p>
      </div>

      {locked > 0n && (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          🔒 {formatSol(locked)} SOL están en la Olla de Oro (siguen en tu bóveda on-chain).
        </p>
      )}
    </section>
  );
}
