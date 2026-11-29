'use client';

import { useState } from 'react';
import { DAY_MS, DEMO_MODE } from '@/lib/config';

export function DemoPanel(props: {
  demoOffsetMs: number;
  /** Días sin entrar (0 a 30). Si se pasa, reemplaza al total acumulado del reloj virtual. */
  daysInactive?: number;
  onAddDay: () => void;
  onReset: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  if (!DEMO_MODE) return null;
  const days = Math.round(props.demoOffsetMs / DAY_MS);

  return (
    <section className="rounded-3xl border-2 border-dashed border-violet-300 bg-violet-50/60 p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-violet-800">🧪 Modo Demo</p>
        <p className="text-xs text-violet-700">
          {props.daysInactive !== undefined
            ? `Día ${props.daysInactive} sin entrar · el robo es al día 30`
            : `Reloj virtual: +${days} día${days === 1 ? '' : 's'}`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={props.onAddDay}
          className="flex-1 rounded-2xl bg-violet-600 px-4 py-3 font-semibold text-white hover:bg-violet-700"
        >
          Modo Demo: siguiente evento
        </button>
        {confirming ? (
          <div className="flex flex-1 gap-2">
            <button
              type="button"
              onClick={() => {
                props.onReset();
                setConfirming(false);
              }}
              className="flex-1 rounded-2xl bg-red-600 px-3 py-3 text-sm font-semibold text-white hover:bg-red-700"
            >
              Sí, reiniciar
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-2xl border border-zinc-300 bg-white px-3 py-3 text-sm hover:bg-zinc-50"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="rounded-2xl border border-violet-300 bg-white px-4 py-3 text-sm font-medium text-violet-800 hover:bg-violet-100"
          >
            Reiniciar demo
          </button>
        )}
      </div>
      <p className="mt-2 text-xs text-violet-700">
        Cada toque salta al siguiente día clave (5, 8, 12, 16, 20, 24, 27, 29 y 30). Reiniciar borra monedas, racha y
        olla de esta wallet. Tus SOL on-chain no cambian.
      </p>
    </section>
  );
}
