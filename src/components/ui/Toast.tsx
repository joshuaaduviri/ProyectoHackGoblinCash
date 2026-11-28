'use client';

import { useCallback, useEffect, useState } from 'react';

type Toast = { id: number; text: string; tone: 'ok' | 'error' };

/** Toast mínimo: `const [toastEl, toast] = useToast(); toast('Guardado')`. */
export function useToast(ms = 2200) {
  const [current, setCurrent] = useState<Toast | null>(null);

  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => setCurrent(null), ms);
    return () => clearTimeout(t);
  }, [current, ms]);

  const show = useCallback((text: string, tone: Toast['tone'] = 'ok') => setCurrent({ id: Date.now(), text, tone }), []);

  const el = current ? (
    <div
      key={current.id}
      role="status"
      className={`gc-pop fixed inset-x-0 bottom-24 z-50 mx-auto w-fit max-w-[90vw] rounded-2xl px-4 py-2.5 text-sm font-medium text-white shadow-lg ${
        current.tone === 'ok' ? 'bg-zinc-900' : 'bg-red-600'
      }`}
    >
      {current.text}
    </div>
  ) : null;

  return [el, show] as const;
}
