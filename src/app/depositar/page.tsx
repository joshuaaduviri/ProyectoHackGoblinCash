'use client';

import { PageHeader } from '@/components/ui/Card';
import { ConnectButton } from '@/components/wallet/ConnectButton';
import { DepositForm } from '@/components/deposit/DepositForm';
import { useGame } from '@/hooks/useGame';
import { useVault } from '@/hooks/useVault';
import { explorerAddressUrl, shortAddress } from '@/lib/solana/explorer';
import { formatSol } from '@/lib/solana/split';

function VaultCard() {
  const { vault, lamports, error } = useVault();
  if (!vault) return null;
  return (
    <div className="rounded-2xl bg-violet-600 p-5 text-white">
      <p className="text-sm opacity-80">🐷 Tu chanchito (saldo on-chain)</p>
      <p className="text-3xl font-bold">{lamports === null ? '…' : `${formatSol(lamports)} SOL`}</p>
      <a
        href={explorerAddressUrl(vault)}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm underline opacity-90"
      >
        {shortAddress(vault, 6)} en Explorer
      </a>
      {error && <p className="mt-1 text-sm text-red-100">{error}</p>}
    </div>
  );
}

export default function DepositarPage() {
  const game = useGame(); // Paso 2: el depósito verificado dispara DEPOSIT_CONFIRMED (+10 monedas)
  return (
    <main className="mx-auto w-full max-w-lg space-y-5 px-4 pb-28 pt-6">
      <PageHeader
        title="Depositar ingreso"
        right={<span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">Devnet</span>}
      />
      <p className="text-sm text-zinc-600">
        Una sola transacción firmada por tu wallet, con dos transferencias del System Program: el (100−X)% queda en tu
        cuenta principal (la wallet conectada) y el X% va a tu Chanchito.
      </p>
      <ConnectButton />
      <VaultCard />
      {game.save && (
        <p className="text-sm text-zinc-600">
          🪙 {game.save.coins.balance} monedas · cada depósito verificado suma +10
        </p>
      )}
      {/* key: al cargar los Ajustes de esta wallet, el formulario arranca con su % y destino guardados */}
      <DepositForm
        key={game.save ? `${game.save.owner}:${game.save.settings.savePercent}:${game.save.settings.spendingAddress ?? ''}` : 'sin-ajustes'}
        defaultPercent={game.save?.settings.savePercent}
        defaultSpendingAddress={game.save?.settings.spendingAddress}
        onConfirmed={game.depositConfirmed}
      />
    </main>
  );
}
