'use client';

import { ButtonLink } from '@/components/ui/Button';
import { Card, PageHeader } from '@/components/ui/Card';
import { ConnectButton } from '@/components/wallet/ConnectButton';
import { useGame } from '@/hooks/useGame';
import { useMounted } from '@/hooks/useMounted';
import { explorerAddressUrl, explorerTxUrl, shortAddress } from '@/lib/solana/explorer';
import { formatSol } from '@/lib/solana/split';

const fmtDate = (ms: number) =>
  new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(ms);

export default function HistorialPage() {
  const mounted = useMounted();
  const game = useGame();
  const { save } = game;
  const totalSaved = save?.deposits.reduce((acc, d) => acc + BigInt(d.savedLamports), 0n) ?? 0n;

  return (
    <main className="mx-auto w-full max-w-lg space-y-4 px-4 pb-28 pt-6">
      <PageHeader title="Historial" subtitle="Cada depósito es una firma verificable en Devnet" />

      {!mounted ? null : !save ? (
        game.owner === null ? (
          <Card title="Conecta tu wallet" subtitle="El historial se guarda por wallet en este navegador.">
            <ConnectButton />
          </Card>
        ) : (
          <div className="h-48 animate-pulse rounded-3xl bg-zinc-100" />
        )
      ) : save.deposits.length === 0 ? (
        <Card className="text-center">
          <p className="text-4xl" aria-hidden>
            🧾
          </p>
          <p className="mt-2 font-semibold">Aún no hay depósitos</p>
          <p className="mb-4 text-sm text-zinc-500">Tu primer ingreso dividido aparecerá aquí con su enlace a Explorer.</p>
          <ButtonLink href="/depositar" className="w-full">
            Hacer mi primer depósito
          </ButtonLink>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-3xl bg-violet-600 p-4 text-white">
              <p className="text-xs opacity-80">Ahorrado aquí</p>
              <p className="text-xl font-bold">{formatSol(totalSaved)} SOL</p>
            </div>
            <div className="rounded-3xl bg-white p-4 ring-1 ring-zinc-100">
              <p className="text-xs text-zinc-500">Depósitos</p>
              <p className="text-xl font-bold">{save.deposits.length}</p>
            </div>
          </div>

          <ul className="space-y-3">
            {save.deposits.map((d) => (
              <li key={d.signature} className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-zinc-100">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{formatSol(BigInt(d.totalLamports))} SOL divididos</p>
                    <p className="text-xs text-zinc-500">{fmtDate(d.at)}</p>
                  </div>
                  {d.verified && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">✓ Verificado</span>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-2xl bg-violet-50 p-2.5">
                    <p className="text-xs text-violet-700">🐷 Chanchito {d.percent}%</p>
                    <p className="font-semibold">{formatSol(BigInt(d.savedLamports))} SOL</p>
                  </div>
                  <div className="rounded-2xl bg-zinc-50 p-2.5">
                    <p className="text-xs text-zinc-500">
                      {d.spendingAddress === save.owner ? 'Cuenta principal' : `Otra · ${shortAddress(d.spendingAddress)}`}
                    </p>
                    <p className="font-semibold">{formatSol(BigInt(d.spentLamports))} SOL</p>
                  </div>
                </div>
                <a
                  href={explorerTxUrl(d.signature)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-block font-mono text-xs text-violet-700 underline"
                >
                  {shortAddress(d.signature, 8)} · ver en Explorer ↗
                </a>
              </li>
            ))}
          </ul>

          <a
            href={explorerAddressUrl(save.vaultAddress)}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-center text-sm text-violet-700 underline"
          >
            Ver todo el historial on-chain del Chanchito ↗
          </a>
        </>
      )}
    </main>
  );
}
