import Link from 'next/link';

// Vista temporal de Inicio. En el Paso 3 (C) se reemplaza por chanchito, duendes y olla.
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-6 px-4 text-center">
      <p className="text-6xl" aria-hidden>
        🐷
      </p>
      <h1 className="text-3xl font-bold">Goblin Cash</h1>
      <p className="text-zinc-600">
        Separa tu ahorro en el mismo momento en que llega tu ingreso, con una sola transacción en Solana Devnet.
      </p>
      <Link
        href="/depositar"
        className="rounded-xl bg-violet-600 px-6 py-3 text-lg font-semibold text-white hover:bg-violet-700"
      >
        Depositar ingreso
      </Link>
    </main>
  );
}
