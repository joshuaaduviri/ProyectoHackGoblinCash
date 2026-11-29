// CONTRATO: constantes del juego y de red. Congelado: avisar al grupo antes de cambiarlo.
import type { SavePercent } from './types';

// ── Red ──────────────────────────────────────────────────────────────────────
export const CHAIN = 'solana:devnet' as const;
export const CLUSTER = 'devnet' as const;
export const RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || 'https://api.devnet.solana.com';
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
export const EXPLORER_BASE = 'https://explorer.solana.com';
export const FAUCET_URL = 'https://faucet.solana.com/';

// ── Bóveda (chanchito) ───────────────────────────────────────────────────────
export const VAULT_SEED = 'goblincash-v1'; // createAddressWithSeed(wallet, VAULT_SEED, System Program)

// ── Depósito dividido ────────────────────────────────────────────────────────
export const LAMPORTS_PER_SOL = 1_000_000_000n;
export const SAVE_PERCENTS: readonly SavePercent[] = [5, 10, 20];
export const DEFAULT_SAVE_PERCENT: SavePercent = 10;
export const MIN_DEPOSIT_LAMPORTS = 50_000_000n; // 0.05 SOL
export const BASE_FEE_LAMPORTS = 5_000n; // 1 firma
export const RENT_EXEMPT_ZERO_FALLBACK = 890_880n; // getMinimumBalanceForRentExemption(0) si el RPC falla
export const VAULT_POLL_MS = 15_000;

// ── Juego ────────────────────────────────────────────────────────────────────
export const DAY_MS = 86_400_000;
export const MAX_GOBLIN_LEVEL = 4;
// Duendes en escena por nivel (día 0..4) y toques que necesita CADA duende.
export const GOBLINS_PER_LEVEL = [0, 3, 3, 4, 0] as const;
export const TAPS_PER_GOBLIN = [0, 2, 2, 3, 0] as const;
export const GOBLIN_REWARD = 5; // monedas por duende espantado
export const SCARE_REWARD_UNIT = 10; // bono al limpiar la escena = 10 × (4 − nivel): premia entrar temprano
export const DEPOSIT_REWARD = 10;
export const POT_LOCK_MS = 3 * DAY_MS;
export const UNLOCK_COST = 40;
export const RECONCILE_MS = 30_000;
export const MAX_DEPOSITS = 50;
export const MAX_EVENTS = 20;
export const STORAGE_PREFIX = 'goblincash:v1:';
export const DEFAULT_GOAL_LAMPORTS = 1_000_000_000n; // meta del chanchito: 1 SOL

export const TREASURY_ADDRESS = process.env.NEXT_PUBLIC_TREASURY_ADDRESS || '';
export const UNLOCK_FEE_MIN_LAMPORTS = 1_000_000n; // 0.001 SOL