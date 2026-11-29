'use client';

import { useState } from 'react';
import { formatSol, solToLamports } from '@/lib/solana/split';
import type { SavePercent } from '@/lib/types';

const MIN_PERCENT = 1;
const MAX_PERCENT = 50;
const PRESET_GOALS = ['0.5', '1', '2', '5'];

/** Pantalla obligatoria al entrar: ¿cuánto quieres ahorrar? y ¿qué % de cada ingreso apartas? */
export function GoalSetup(props: {
  initialGoalSol?: string;
  initialPercent?: SavePercent;
  onSave: (goalLamports: string, percent: SavePercent) => void;
}) {
  const [goal, setGoal] = useState(props.initialGoalSol ?? '1');
  const [percent, setPercent] = useState<SavePercent>(props.initialPercent ?? 10);

  let goalLamports: bigint | null = null;
  try {
    const g = solToLamports(goal);
    goalLamports = g > 0n ? g : null;
  } catch {
    goalLamports = null;
  }
  // Ingresos totales necesarios para juntar la meta apartando `percent` % de cada uno.
  const incomeNeeded = goalLamports ? (goalLamports * 100n) / BigInt(percent) : null;

  return (
    <section className="space-y-5 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-zinc-100">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-zinc-900">¿Cuánto quieres ahorrar?</h2>
        <p className="text-sm text-zinc-600">
          Tu chanchito se llena con esta meta. Mientras no esté lleno, no podrás retirar el dinero apartado.
        </p>
      </div>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-zinc-700">Mi meta (SOL de Devnet)</span>
        <input
          inputMode="decimal"
          autoComplete="off"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-lg outline-none focus:border-violet-500"
          placeholder="1"
        />
        {goal.trim() !== '' && !goalLamports && (
          <span className="text-xs text-red-600">Escribe una meta válida mayor a 0.</span>
        )}
      </label>
      <div className="flex gap-2">
        {PRESET_GOALS.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGoal(g)}
            aria-pressed={goal === g}
            className={`flex-1 rounded-xl border px-3 py-1.5 text-sm font-medium ${
              goal === g ? 'border-violet-600 bg-violet-600 text-white' : 'border-zinc-300 hover:bg-zinc-50'
            }`}
          >
            {g} SOL
          </button>
        ))}
      </div>

      <fieldset className="space-y-2">
        <legend className="flex w-full items-baseline justify-between text-sm font-medium text-zinc-700">
          <span>% que aparto de cada ingreso</span>
          <span className="text-2xl font-bold text-violet-700">{percent}%</span>
        </legend>
        <input
          type="range"
          min={MIN_PERCENT}
          max={MAX_PERCENT}
          step={1}
          value={percent}
          onChange={(e) => setPercent(Number(e.target.value))}
          aria-label="Porcentaje de ahorro"
          className="w-full accent-violet-600"
        />
        <div className="flex justify-between text-xs text-zinc-500">
          <span>{MIN_PERCENT}%</span>
          <span>{MAX_PERCENT}%</span>
        </div>
      </fieldset>

      {incomeNeeded && (
        <p className="rounded-xl bg-violet-50 p-3 text-sm text-violet-900">
          Para llenar el chanchito apartando {percent}% necesitas recibir unos <b>{formatSol(incomeNeeded)} SOL</b> en total.
        </p>
      )}

      <button
        type="button"
        disabled={!goalLamports}
        onClick={() => goalLamports && props.onSave(goalLamports.toString(), percent)}
        className="w-full rounded-xl bg-violet-600 px-4 py-3 text-lg font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Empezar a ahorrar
      </button>
    </section>
  );
}
