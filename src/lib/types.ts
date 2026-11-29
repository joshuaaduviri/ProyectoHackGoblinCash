// CONTRATO compartido entre A, B y C. Congelado: avisar al grupo antes de cambiarlo.

/** Porcentaje entero de ahorro, de 1 a 50 (la interfaz lo limita). */
export type SavePercent = number;
export type GoblinLevel = 0 | 1 | 2 | 3 | 4;
export type LamportsStr = string; // bigint serializado: JSON no admite bigint

/** Duendes en escena para el nivel actual. hits[i] = toques recibidos por el duende i (fuera si llega a tapsPerGoblin). */
export interface GoblinScene {
  level: GoblinLevel;
  hits: number[];
}

export interface DepositRecord {
  signature: string;
  at: number;                 // ms del reloj virtual
  totalLamports: LamportsStr;
  savedLamports: LamportsStr; // X% al chanchito
  spentLamports: LamportsStr; // (100 − X)% a la billetera disponible
  percent: SavePercent;
  spendingAddress: string;
  verified: boolean;          // verifySplitTx() OK
}

export type GameEvent =
  | { type: 'DEPOSIT'; at: number; coins: number; signature: string }
  | { type: 'SCARED'; at: number; level: 1 | 2 | 3; coins: number }
  | { type: 'ROBBED'; at: number; lockedLamports: LamportsStr }
  | { type: 'EMPTY_RAID'; at: number }
  | { type: 'UNLOCKED'; at: number; by: 'time' | 'coins' | 'fee' };

export interface GameSave {
  version: 1;
  owner: string;              // dirección de la wallet
  vaultAddress: string;       // derivada; se guarda solo como caché
  createdAt: number;
  settings: { savePercent: SavePercent; spendingAddress: string | null; goalLamports: LamportsStr; setupDone?: boolean };
  clock: { demoOffsetMs: number };
  goblins: { lastVisitAt: number; scene: GoblinScene };
  streak: { current: number; best: number };
  coins: { balance: number; earnedTotal: number };
  pot: { status: 'EMPTY' | 'LOCKED'; lockedLamports: LamportsStr; lockedAt: number | null; unlockAt: number | null };
  deposits: DepositRecord[];  // más reciente primero, máximo 50
  events: GameEvent[];        // más reciente primero, máximo 20 (feed de la UI)
}

export type GameAction =
  | { type: 'RECONCILE'; now: number; vaultLamports: bigint }
  | { type: 'TAP_GOBLIN'; now: number; goblin: number } // toque a un duende individual
  | { type: 'DEPOSIT_CONFIRMED'; deposit: DepositRecord }
  | { type: 'REDEEM_UNLOCK'; now: number; by?: 'coins' | 'fee' } // 'fee' = pagó la penalización del 1 % (no gasta monedas)
  | { type: 'DEMO_ADD_DAY'; now?: number } // salta al siguiente día clave (5, 8, 12, 16, 20, 24, 27, 29, 30)
  | { type: 'SET_GOAL'; goalLamports: LamportsStr; percent: SavePercent } // pantalla obligatoria de meta + %
  | { type: 'SET_PERCENT'; percent: SavePercent }
  | { type: 'SET_SPENDING_ADDRESS'; address: string }
  | { type: 'RESET_DEMO'; now: number };
