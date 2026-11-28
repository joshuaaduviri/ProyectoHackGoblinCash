'use client';

import Link from 'next/link';
import { ConnectButton } from '@/components/wallet/ConnectButton';
import { DepositForm } from '@/components/deposit/DepositForm';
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
  return (
    <main className="mx-auto max-w-lg space-y-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-sm text-zinc-500 hover:underline">
          ← Inicio
        </Link>
        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">Devnet</span>
      </div>
      <h1 className="text-2xl font-bold">Depositar ingreso</h1>
      <p className="text-sm text-zinc-600">
        Una sola transacción firmada por tu wallet, con dos transferencias del System Program: el (100−X)% queda en tu
        cuenta principal (la wallet conectada) y el X% va a tu Chanchito.
      </p>
      <ConnectButton />
      <VaultCard />
      <DepositForm />
    </main>
  );
}
