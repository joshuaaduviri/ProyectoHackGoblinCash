'use client';

import { ButtonLink } from '@/components/ui/Button';
import { DemoPanel } from '@/components/demo/DemoPanel';
import { GoalSetup } from '@/components/goals/GoalSetup';
import { GoblinTrack } from '@/components/goblins/GoblinTrack';
import { Piggy } from '@/components/piggy/Piggy';
import { GoldPot } from '@/components/pot/GoldPot';
import { ConnectButton } from '@/components/wallet/ConnectButton';
import { useGame } from '@/hooks/useGame';
import { useMounted } from '@/hooks/useMounted';
import { explorerTxUrl } from '@/lib/solana/explorer';
import { formatSol } from '@/lib/solana/split';
import { DEMO_MODE, UNLOCK_COST } from '@/lib/config';
import { inactiveDays, piggyStage, toBig } from '@/lib/game/rules';
import type { GameEvent } from '@/lib/types';

function eventText(e: GameEvent): string {
  switch (e.type) {
    case 'DEPOSIT':
      return `Depósito verificado · +${e.coins} monedas`;
    case 'SCARED':
      return `Espantaste a todos los duendes del nivel ${e.level} · +${e.coins} monedas`;
    case 'ROBBED':
      return `Los duendes se llevaron ${formatSol(BigInt(e.lockedLamports))} SOL a la olla`;
    case 'EMPTY_RAID':
      return 'Los duendes llegaron, pero el chanchito estaba vacío';
    case 'UNLOCKED':
      if (e.by === 'coins') return `Rescataste la olla con ${UNLOCK_COST} monedas`;
      if (e.by === 'fee') return 'Rescataste la olla pagando la penalización del 1%';
      return 'La olla se liberó con el tiempo';
  }
}

function Welcome() {
  return (
    <section className="space-y-4 rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-zinc-100">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/art/chanchito-2.svg" alt="" className="mx-auto h-32 w-auto" />
      <h2 className="text-xl font-bold">Ahorra antes de gastar</h2>
      <p className="text-sm text-zinc-600">
        Cada ingreso se divide en una sola transacción de Solana Devnet: lo disponible vuelve a tu wallet y un % va
        directo a tu chanchito. Cuídalo de los duendes entrando cada día.
      </p>
      <div className="flex justify-center">
        <ConnectButton />
      </div>
    </section>
  );
}

export default function Home() {
  const mounted = useMounted();
  const game = useGame();
  const { save } = game;

  return (
    <main className="mx-auto w-full max-w-lg space-y-4 px-4 pb-44 pt-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Goblin Cash</h1>
          <p className="text-xs text-zinc-500">Solana Devnet</p>
        </div>
        {save && (
          <div className="flex gap-2 text-sm font-semibold">
            <span className="rounded-full bg-amber-100 px-3 py-1.5 text-amber-800" title="Monedas internas (sin valor monetario)">
              🪙 {save.coins.balance}
            </span>
            <span className="rounded-full bg-orange-100 px-3 py-1.5 text-orange-800" title="Racha">
              🔥 {save.streak.current}
            </span>
          </div>
        )}
      </header>

      {!mounted ? null : !save ? (
        game.owner === null ? (
          <Welcome />
        ) : (
          <div className="h-64 animate-pulse rounded-3xl bg-zinc-100" />
        )
      ) : !save.settings.setupDone ? (
        // Primera vez: la meta y el porcentaje son obligatorios antes de ver el chanchito.
        <>
          <ConnectButton />
          <GoalSetup
            initialGoalSol={formatSol(toBig(save.settings.goalLamports))}
            initialPercent={save.settings.savePercent}
            onSave={game.setGoal}
          />
        </>
      ) : (
        <>
          <ConnectButton />
          <Piggy
            lamports={game.piggyLamports}
            lockedLamports={save.pot.lockedLamports}
            goalLamports={save.settings.goalLamports}
            vault={save.vaultAddress}
          />
          <ButtonLink href="/depositar" size="lg" className="w-full">
            Depositar ingreso · {save.settings.savePercent}% al Chanchito
          </ButtonLink>
          <GoblinTrack
            level={game.level}
            scene={game.scene}
            tapsNeeded={game.tapsNeeded}
            streak={save.streak.current}
            piggyStage={piggyStage(game.piggyLamports ?? 0n, toBig(save.settings.goalLamports))}
            realDay={inactiveDays(save.goblins.lastVisitAt, game.now)}
            events={save.events}
            onTap={game.tapGoblin}
          />
          <GoldPot
            pot={save.pot}
            coins={save.coins.balance}
            now={game.now}
            onRedeem={game.redeem}
            onRedeemFee={game.feeAvailable ? game.redeemWithFee : undefined}
            feeBusy={game.feeBusy}
          />
          {game.feeError && (
            <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-800" role="alert">
              {game.feeError}
            </p>
          )}
          <DemoPanel
            demoOffsetMs={save.clock.demoOffsetMs}
            daysInactive={inactiveDays(save.goblins.lastVisitAt, game.now)}
            onAddDay={game.addDay}
            onReset={game.resetDemo}
          />

          {save.events.length > 0 && (
            <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-zinc-100">
              <p className="mb-2 text-sm font-medium text-zinc-700">Actividad</p>
              <ul className="space-y-2 text-sm">
                {save.events.slice(0, 6).map((e, i) => (
                  <li key={`${e.type}-${e.at}-${i}`} className="flex items-center justify-between gap-2 text-zinc-600">
                    <span>{eventText(e)}</span>
                    {e.type === 'DEPOSIT' && (
                      <a
                        href={explorerTxUrl(e.signature)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-xs text-violet-700 underline"
                      >
                        Explorer
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {/* Botón de demo siempre visible, flotando sobre la barra de navegación */}
      {save?.settings.setupDone && DEMO_MODE && (
        <div
          className="pointer-events-none fixed inset-x-0 z-30 px-4"
          style={{ bottom: 'calc(4.5rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <div className="mx-auto flex max-w-lg justify-end">
            <button
              type="button"
              onClick={game.addDay}
              className="pointer-events-auto rounded-full bg-zinc-900 px-5 py-3 text-sm font-semibold text-white shadow-xl ring-4 ring-white hover:bg-zinc-800 active:scale-95"
            >
              🧪 Modo Demo: siguiente evento
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
