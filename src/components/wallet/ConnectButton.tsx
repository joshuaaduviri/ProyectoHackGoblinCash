'use client';

import {
  useConnect,
  useConnectedWallet,
  useDisconnect,
  useIsWalletReady,
  useWallets,
} from '@solana/kit-plugin-wallet/react';
import { useMounted } from '@/hooks/useMounted';
import { client } from '@/lib/solana/client';
import { shortAddress } from '@/lib/solana/explorer';

function phantomBrowseUrl() {
  const url = encodeURIComponent(window.location.href);
  const ref = encodeURIComponent(window.location.origin);
  return `https://phantom.app/ul/browse/${url}?ref=${ref}`;
}

export function ConnectButton() {
  const mounted = useMounted();
  const ready = useIsWalletReady(client);
  const wallets = useWallets(client);
  const connected = useConnectedWallet(client);
  const connect = useConnect(client);
  const disconnect = useDisconnect(client);

  if (!mounted || !ready) {
    return <div className="h-11 w-48 animate-pulse rounded-xl bg-zinc-200" aria-label="Cargando wallet" />;
  }

  if (connected) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">
          {connected.wallet.name} · {shortAddress(connected.account.address)} · Devnet
        </span>
        <button
          type="button"
          onClick={() => disconnect.dispatch()}
          disabled={disconnect.isRunning}
          className="rounded-xl border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-50 disabled:opacity-50"
        >
          Desconectar
        </button>
      </div>
    );
  }

  if (wallets.length === 0) {
    return (
      <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-medium">No encontramos una wallet compatible con Solana Devnet.</p>
        <p>
          Instala la extensión de Phantom y actívale el modo de prueba: Settings → Developer Settings → Testnet
          Mode → Solana Devnet. En el celular, abre la app dentro de Phantom.
        </p>
        <a
          href={phantomBrowseUrl()}
          className="inline-block rounded-lg bg-violet-600 px-3 py-2 font-medium text-white hover:bg-violet-700"
        >
          Abrir en Phantom
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {wallets.map((w) => (
          <button
            key={w.name}
            type="button"
            onClick={() => connect.dispatch(w)}
            disabled={connect.isRunning}
            className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 font-medium text-white hover:bg-violet-700 disabled:opacity-50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {w.icon && <img src={w.icon} alt="" className="h-5 w-5" />}
            {connect.isRunning ? 'Conectando…' : `Conectar ${w.name}`}
          </button>
        ))}
      </div>
      {connect.error != null && (
        <p className="text-sm text-red-600">
          No se pudo conectar. Revisa que Phantom esté en Testnet Mode → Solana Devnet.
        </p>
      )}
    </div>
  );
}
