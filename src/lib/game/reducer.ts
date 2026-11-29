import { DAY_MS, DEPOSIT_REWARD, MAX_DEPOSITS, MAX_EVENTS, POT_LOCK_MS, UNLOCK_COST } from '@/lib/config';
import type { GameAction, GameEvent, GameSave } from '@/lib/types';
import { createSave } from '@/lib/storage/save';
import { nowMs } from './clock';
import {
  freshScene,
  goblinLevel,
  goblinReward,
  inactiveDays,
  nextDemoDay,
  piggyLamports,
  sceneFor,
  scareReward,
  tapsRequired,
  toBig,
  waveReward,
} from './rules';

const pushEvent = (events: GameEvent[], e: GameEvent) => [e, ...events].slice(0, MAX_EVENTS);

const emptyPot = (): GameSave['pot'] => ({ status: 'EMPTY', lockedLamports: '0', lockedAt: null, unlockAt: null });

const clampPercent = (n: number) => Math.min(50, Math.max(1, Math.round(n)));

/** Reducer puro: mismo estado + misma acción → mismo resultado. Devuelve `state` tal cual si nada cambia. */
export function gameReducer(state: GameSave, action: GameAction): GameSave {
  switch (action.type) {
    case 'RECONCILE': {
      const { now, vaultLamports } = action;
      let s = state;

      // La olla nunca puede bloquear más de lo que hay en la bóveda (p. ej., tras un retiro).
      const locked = toBig(s.pot.lockedLamports);
      if (s.pot.status === 'LOCKED' && locked > vaultLamports) {
        s = { ...s, pot: { ...s.pot, lockedLamports: (vaultLamports > 0n ? vaultLamports : 0n).toString() } };
      }

      // 1. Primero, liberar la olla si ya pasaron los 3 días.
      if (s.pot.status === 'LOCKED' && s.pot.unlockAt !== null && now >= s.pot.unlockAt) {
        s = { ...s, pot: emptyPot(), events: pushEvent(s.events, { type: 'UNLOCKED', at: now, by: 'time' }) };
      }

      // 2. Después, si los duendes llegaron (nivel 4 = día 30), el robo.
      if (goblinLevel(s.goblins.lastVisitAt, now) === 4) {
        const visible = piggyLamports(vaultLamports, s);
        const base = { ...s, goblins: { lastVisitAt: now, scene: freshScene(0) }, streak: { ...s.streak, current: 0 } };
        if (visible > 0n) {
          const total = toBig(s.pot.lockedLamports) + visible; // otro robo: suma y reinicia los 3 días
          s = {
            ...base,
            pot: { status: 'LOCKED', lockedLamports: total.toString(), lockedAt: now, unlockAt: now + POT_LOCK_MS },
            events: pushEvent(s.events, { type: 'ROBBED', at: now, lockedLamports: visible.toString() }),
          };
        } else {
          s = { ...base, events: pushEvent(s.events, { type: 'EMPTY_RAID', at: now }) };
        }
      }

      // 3. Si avanzó el día, entra una oleada nueva de duendes para ese nivel.
      const level = goblinLevel(s.goblins.lastVisitAt, now);
      const scene = sceneFor(s.goblins.scene, level);
      if (scene !== s.goblins.scene) s = { ...s, goblins: { ...s.goblins, scene } };
      return s;
    }

    case 'TAP_GOBLIN': {
      const { now, goblin } = action;
      const level = goblinLevel(state.goblins.lastVisitAt, now);
      if (level < 1 || level > 3) return state;
      const scene = sceneFor(state.goblins.scene, level);
      const need = tapsRequired(level);
      if (goblin < 0 || goblin >= scene.hits.length || scene.hits[goblin] >= need) return state;

      const hits = scene.hits.slice();
      hits[goblin] += 1;
      const gained = hits[goblin] === need ? goblinReward(level) : 0; // este duende sale corriendo
      const coins = { balance: state.coins.balance + gained, earnedTotal: state.coins.earnedTotal + gained };

      if (!hits.every((h) => h >= need)) {
        return { ...state, coins, goblins: { ...state.goblins, scene: { level, hits } } };
      }

      // ¡Escena limpia! Día 0, racha +1 y bono.
      const bonus = scareReward(level);
      const current = state.streak.current + 1;
      return {
        ...state,
        goblins: { lastVisitAt: now, scene: freshScene(0) },
        streak: { current, best: Math.max(state.streak.best, current) },
        coins: { balance: coins.balance + bonus, earnedTotal: coins.earnedTotal + bonus },
        events: pushEvent(state.events, { type: 'SCARED', at: now, level: level as 1 | 2 | 3, coins: waveReward(level) }),
      };
    }

    case 'DEPOSIT_CONFIRMED': {
      const d = action.deposit;
      if (!d.verified || state.deposits.some((x) => x.signature === d.signature)) return state; // sin duplicar firmas
      return {
        ...state,
        deposits: [d, ...state.deposits].slice(0, MAX_DEPOSITS),
        coins: { balance: state.coins.balance + DEPOSIT_REWARD, earnedTotal: state.coins.earnedTotal + DEPOSIT_REWARD },
        events: pushEvent(state.events, { type: 'DEPOSIT', at: d.at, coins: DEPOSIT_REWARD, signature: d.signature }),
      };
    }

    case 'REDEEM_UNLOCK': {
      const by = action.by ?? 'coins';
      if (state.pot.status !== 'LOCKED') return state;
      if (by === 'coins' && state.coins.balance < UNLOCK_COST) return state;
      return {
        ...state,
        pot: emptyPot(),
        goblins: { lastVisitAt: action.now, scene: freshScene(0) }, // rescate: el chanchito vuelve a Día 0
        coins: by === 'coins' ? { ...state.coins, balance: state.coins.balance - UNLOCK_COST } : state.coins,
        events: pushEvent(state.events, { type: 'UNLOCKED', at: action.now, by }),
      };
    }

    case 'DEMO_ADD_DAY': {
      // Modo Demo: salta directo al siguiente día clave (5, 8, 12, 16, 20, 24, 27, 29, 30).
      const now = action.now ?? nowMs(state.clock.demoOffsetMs);
      const days = inactiveDays(state.goblins.lastVisitAt, now);
      const jumpDays = Math.max(1, nextDemoDay(days) - days);
      return { ...state, clock: { demoOffsetMs: state.clock.demoOffsetMs + jumpDays * DAY_MS } };
    }

    case 'SET_PERCENT': {
      const percent = clampPercent(action.percent);
      return state.settings.savePercent === percent
        ? state
        : { ...state, settings: { ...state.settings, savePercent: percent } };
    }

    case 'SET_GOAL': {
      let goal: bigint;
      try {
        goal = BigInt(action.goalLamports);
      } catch {
        return state;
      }
      if (goal <= 0n) return state;
      return {
        ...state,
        settings: { ...state.settings, goalLamports: goal.toString(), savePercent: clampPercent(action.percent), setupDone: true },
      };
    }

    case 'SET_SPENDING_ADDRESS':
      return { ...state, settings: { ...state.settings, spendingAddress: action.address || null } };

    case 'RESET_DEMO': {
      const fresh = createSave(state.owner, state.vaultAddress, action.now);
      return { ...fresh, settings: state.settings }; // partida nueva; se conservan los ajustes
    }

    default:
      return state;
  }
}
