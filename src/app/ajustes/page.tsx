'use client';

import { useState, useSyncExternalStore } from 'react';
import { isAddress } from '@solana/kit';
import { DemoPanel } from '@/components/demo/DemoPanel';
import { Button } from '@/components/ui/Button';
import { Card, PageHeader } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { ConnectButton } from '@/components/wallet/ConnectButton';
import { useGame } from '@/hooks/useGame';
import { useMounted } from '@/hooks/useMounted';
import { CLUSTER, FAUCET_URL, RPC_URL, SAVE_PERCENTS } from '@/lib/config';
import { canInstall, isStandalone, promptInstall, subscribeInstall } from '@/lib/pwa';
import { explorerAddressUrl, shortAddress } from '@/lib/solana/explorer';
import { formatSol } from '@/lib/solana/split';
import type { GameSave } from '@/lib/types';

function SpendingSettings({
  save,
  onSave,
  toast,
}: {
  save: GameSave;
  onSave: (address: string) => void;
  toast: (text: string, tone?: 'ok' | 'error') => void;
}) {
  const saved = save.settings.spendingAddress;
  const [mode, setMode] = useState<'main' | 'other'>(saved ? 'other' : 'main');
  const [other, setOther] = useState(saved ?? '');

  const chooseMain = () => {
    setMode('main');
    if (saved) {
      onSave('');
      toast('El resto volverá a tu cuenta principal');
    }
  };

  const saveOther = () => {
    const v = other.trim();
    if (!isAddress(v)) return toast('Esa dirección de Solana no es válida', 'error');
    if (v === save.vaultAddress) return toast('No puede ser tu Chanchito', 'error');
    if (v === save.owner) {
      chooseMain();
      return;
    }
    onSave(v);
    toast('Otra billetera guardada');
  };

  return (
    <div className="space-y-2">
      <label
        className={`flex cursor-pointer items-start gap-3 rounded-2xl p-3 ring-1 ${
          mode === 'main' ? 'bg-violet-50 ring-violet-300' : 'ring-zinc-200'
        }`}
      >
        <input type="radio" name="dest" checked={mode === 'main'} onChange={chooseMain} className="mt-1 accent-violet-600" />
        <span className="min-w-0">
          <span className="block font-medium text-zinc-900">Mi cuenta principal (recomendado)</span>
          <span className="block font-mono text-xs text-zinc-500">{shortAddress(save.owner, 6)} · la wallet conectada</span>
        </span>
      </label>
      <label
        className={`flex cursor-pointer items-start gap-3 rounded-2xl p-3 ring-1 ${
          mode === 'other' ? 'bg-violet-50 ring-violet-300' : 'ring-zinc-200'
        }`}
      >
        <input type="radio" name="dest" checked={mode === 'other'} onChange={() => setMode('other')} className="mt-1 accent-violet-600" />
        <span className="block font-medium text-zinc-900">Otra billetera (opcional)</span>
      </label>
      {mode === 'other' && (
        <div className="flex gap-2">
          <input
            value={other}
            onChange={(e) => setOther(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            placeholder="Dirección Solana de Devnet"
            className="min-w-0 flex-1 rounded-2xl border border-zinc-300 px-3 py-2.5 font-mono text-sm outline-none focus:border-violet-500"
          />
          <Button onClick={saveOther}>Guardar</Button>
        </div>
      )}
    </div>
  );
}

function InstallCard() {
  const available = useSyncExternalStore(subscribeInstall, canInstall, () => false);
  const standalone = useSyncExternalStore(
    () => () => {},
    isStandalone,
    () => false,
  );
  return (
    <Card title="Instalar la app" subtitle="Úsala como app desde tu pantalla de inicio.">
      {standalone ? (
        <p className="text-sm text-emerald-700">✅ Ya estás usando Goblin Cash instalada.</p>
      ) : available ? (
        <Button onClick={() => void promptInstall()} className="w-full">
          📲 Instalar Goblin Cash
        </Button>
      ) : (
        <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-600">
          <li>Chrome / Edge (escritorio o Android): menú ⋮ → “Instalar Goblin Cash” o el ícono de instalar en la barra.</li>
          <li>iPhone (Safari): Compartir → “Agregar a inicio”.</li>
          <li>Para firmar, en el celular abre la app dentro del navegador de Phantom.</li>
        </ul>
      )}
    </Card>
  );
}

export default function AjustesPage() {
  const mounted = useMounted();
  const game = useGame();
  const [toastEl, toast] = useToast();
  const { save } = game;

  return (
    <main className="mx-auto w-full max-w-lg space-y-4 px-4 pb-28 pt-6">
      <PageHeader title="Ajustes" subtitle="Tu ahorro, tu wallet y la app" />

      {!mounted ? null : !save ? (
        game.owner === null ? (
          <Card title="Conecta tu wallet" subtitle="Los ajustes se guardan por wallet en este navegador.">
            <ConnectButton />
          </Card>
        ) : (
          <div className="h-48 animate-pulse rounded-3xl bg-zinc-100" />
        )
      ) : (
        <>
          <Card title="% de ahorro al Chanchito" subtitle="Se usa por defecto en tu próximo depósito.">
            <div className="flex gap-2">
              {SAVE_PERCENTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={save.settings.savePercent === p}
                  onClick={() => {
                    game.setPercent(p);
                    toast(`Ahorro al ${p}% guardado`);
                  }}
                  className={`flex-1 rounded-2xl py-3 text-lg font-bold transition ${
                    save.settings.savePercent === p
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'bg-zinc-50 text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-100'
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm text-zinc-500">
              Ejemplo con 1 SOL: {formatSol(BigInt(save.settings.savePercent) * 10_000_000n)} SOL al Chanchito y{' '}
              {formatSol(BigInt(100 - save.settings.savePercent) * 10_000_000n)} SOL disponibles.
            </p>
          </Card>

          <Card title="¿A dónde va el resto?" subtitle={`El ${100 - save.settings.savePercent}% que no ahorras.`}>
            <SpendingSettings key={save.owner} save={save} onSave={game.setSpendingAddress} toast={toast} />
          </Card>

          <Card title="Tus cuentas en Devnet">
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-500">Cuenta principal</dt>
                <dd>
                  <a href={explorerAddressUrl(save.owner)} target="_blank" rel="noopener noreferrer" className="font-mono text-violet-700 underline">
                    {shortAddress(save.owner, 5)}
                  </a>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-500">Chanchito (derivada)</dt>
                <dd>
                  <a href={explorerAddressUrl(save.vaultAddress)} target="_blank" rel="noopener noreferrer" className="font-mono text-violet-700 underline">
                    {shortAddress(save.vaultAddress, 5)}
                  </a>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-500">Red</dt>
                <dd className="font-medium capitalize">{CLUSTER}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-zinc-500">RPC</dt>
                <dd className="truncate font-mono text-xs text-zinc-600">{RPC_URL.replace(/^https?:\/\//, '')}</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <ConnectButton />
              <a href={FAUCET_URL} target="_blank" rel="noopener noreferrer" className="text-sm text-violet-700 underline">
                Pedir SOL de prueba
              </a>
            </div>
          </Card>

          <InstallCard />

          <DemoPanel demoOffsetMs={save.clock.demoOffsetMs} onAddDay={game.addDay} onReset={game.resetDemo} />

          <p className="px-2 text-center text-xs text-zinc-400">
            Las monedas son puntos internos sin valor monetario. Solo Devnet: nunca uses fondos reales.
          </p>
        </>
      )}
      {toastEl}
    </main>
  );
}
