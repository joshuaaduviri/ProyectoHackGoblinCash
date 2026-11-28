import {
  DAY_MS,
  GOBLIN_REWARD,
  GOBLINS_PER_LEVEL,
  MAX_GOBLIN_LEVEL,
  SCARE_REWARD_UNIT,
  TAPS_PER_GOBLIN,
  UNLOCK_COST,
} from '@/lib/config';
import type { GameSave, GoblinLevel, GoblinScene, LamportsStr } from '@/lib/types';

export const toBig = (v: LamportsStr | null | undefined): bigint => {
  try {
    return v ? BigInt(v) : 0n;
  } catch {
    return 0n;
  }
};

/** min(floor((ahora − lastVisitAt) / 1 día), 4) */
export function goblinLevel(lastVisitAt: number, now: number): GoblinLevel {
  const days = Math.floor((now - lastVisitAt) / DAY_MS);
  return Math.max(0, Math.min(days, MAX_GOBLIN_LEVEL)) as GoblinLevel;
}

/** Duendes que aparecen en escena en este nivel. */
export const goblinCount = (level: GoblinLevel) => GOBLINS_PER_LEVEL[level];

/** Toques que necesita cada duende en este nivel (0 en calma o en robo). */
export const tapsRequired = (level: GoblinLevel) => TAPS_PER_GOBLIN[level];

/** Monedas por cada duende espantado. */
export const goblinReward = (level: GoblinLevel) => (level >= 1 && level <= 3 ? GOBLIN_REWARD : 0);

/** Bono al espantar a TODOS: 10 × (4 − nivel) → 30, 20 o 10. */
export const scareReward = (level: GoblinLevel) =>
  level >= 1 && level <= 3 ? SCARE_REWARD_UNIT * (MAX_GOBLIN_LEVEL - level) : 0;

/** Total que se puede ganar limpiando la escena de este nivel. */
export const waveReward = (level: GoblinLevel) => goblinCount(level) * goblinReward(level) + scareReward(level);

export const freshScene = (level: GoblinLevel): GoblinScene => ({
  level,
  hits: Array.from({ length: goblinCount(level) }, () => 0),
});

/** Escena válida para `level`: la guardada si coincide, si no una nueva oleada. */
export function sceneFor(scene: GoblinScene | undefined, level: GoblinLevel): GoblinScene {
  return scene && scene.level === level && scene.hits.length === goblinCount(level) ? scene : freshScene(level);
}

/** Ahorro visible en el chanchito = saldo on-chain de la bóveda − lo bloqueado en la olla. */
export function piggyLamports(vaultLamports: bigint, save: Pick<GameSave, 'pot'>): bigint {
  const visible = vaultLamports - toBig(save.pot.lockedLamports);
  return visible > 0n ? visible : 0n;
}

/** Etapa visual 0–4: vacío, algo, ≥10 %, ≥50 %, ≥100 % de la meta. */
export function piggyStage(visible: bigint, goal: bigint): 0 | 1 | 2 | 3 | 4 {
  if (visible <= 0n) return 0;
  if (goal <= 0n) return 4;
  const pct = (visible * 100n) / goal;
  if (pct >= 100n) return 4;
  if (pct >= 50n) return 3;
  if (pct >= 10n) return 2;
  return 1;
}

export const potRemainingMs = (save: Pick<GameSave, 'pot'>, now: number) =>
  save.pot.status === 'LOCKED' && save.pot.unlockAt ? Math.max(0, save.pot.unlockAt - now) : 0;

export const canRedeem = (save: Pick<GameSave, 'pot' | 'coins'>) =>
  save.pot.status === 'LOCKED' && save.coins.balance >= UNLOCK_COST;
