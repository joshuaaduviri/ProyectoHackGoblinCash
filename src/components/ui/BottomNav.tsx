'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import '@/lib/pwa'; // captura beforeinstallprompt desde la primera carga

const TABS = [
  { href: '/', label: 'Inicio', icon: '🏠' },
  { href: '/depositar', label: 'Depositar', icon: '🐷', primary: true },
  { href: '/historial', label: 'Historial', icon: '🧾' },
  { href: '/ajustes', label: 'Ajustes', icon: '⚙️' },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 backdrop-blur"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4 px-2 py-1.5">
        {TABS.map((t) => {
          const active = t.href === '/' ? pathname === '/' : pathname.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-medium transition ${
                  active ? 'text-violet-700' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                <span
                  className={`grid h-8 w-12 place-items-center rounded-full text-lg ${
                    active ? 'bg-violet-100' : t.primary ? 'bg-violet-600 text-white' : ''
                  }`}
                  aria-hidden
                >
                  {t.icon}
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
