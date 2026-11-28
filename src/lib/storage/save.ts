import { DEFAULT_GOAL_LAMPORTS, DEFAULT_SAVE_PERCENT, STORAGE_PREFIX } from '@/lib/config';
import type { GameSave } from '@/lib/types';

const keyFor = (owner: string) => `${STORAGE_PREFIX}${owner}`;

export function createSave(owner: string, vaultAddress: string, now: number): GameSave {
  return {
    version: 1,
    owner,
    vaultAddress,
    createdAt: now,
    settings: { savePercent: DEFAULT_SAVE_PERCENT, spendingAddress: null, goalLamports: DEFAULT_GOAL_LAMPORTS.toString() },
    clock: { demoOffsetMs: 0 },
    goblins: { lastVisitAt: now, scene: { level: 0, hits: [] } },
    streak: { current: 0, best: 0 },
    coins: { balance: 0, earnedTotal: 0 },
    pot: { status: 'EMPTY', lockedLamports: '0', lockedAt: null, unlockAt: null },
    deposits: [],
    events: [],
  };
}

function looksValid(x: unknown, owner: string): x is GameSave {
  const s = x as Partial<GameSave> | null;
  return (
    !!s &&
    s.version === 1 &&
    s.owner === owner &&
    typeof s.goblins?.lastVisitAt === 'number' &&
    typeof s.clock?.demoOffsetMs === 'number' &&
    typeof s.coins?.balance === 'number' &&
    (s.pot?.status === 'EMPTY' || s.pot?.status === 'LOCKED') &&
    Array.isArray(s.deposits) &&
    Array.isArray(s.events)
  );
}

/** Solo llamar en el navegador (dentro de useEffect). null si no hay partida o si está corrupta / de otra versión. */
export function loadSave(owner: string): GameSave | null {
  try {
    const raw = window.localStorage.getItem(keyFor(owner));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!looksValid(parsed, owner)) return null;
    // Migración: partidas guardadas antes de los duendes individuales no tienen `scene`.
    const scene = parsed.goblins.scene;
    const okScene =
      scene && typeof scene.level === 'number' && Array.isArray(scene.hits) && scene.hits.every((h) => typeof h === 'number');
    return okScene ? parsed : { ...parsed, goblins: { ...parsed.goblins, scene: { level: 0, hits: [] } } };
  } catch {
    return null;
  }
}

export function writeSave(save: GameSave): void {
  try {
    window.localStorage.setItem(keyFor(save.owner), JSON.stringify(save));
  } catch {
    // Almacenamiento lleno o bloqueado (modo privado): el juego sigue en memoria.
  }
}

export function resetSave(owner: string): void {
  try {
    window.localStorage.removeItem(keyFor(owner));
  } catch {
    // ignorar
  }
}
