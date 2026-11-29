'use client';

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { address } from '@solana/kit';
import { useConnectedWallet } from '@solana/kit-plugin-wallet/react';
import { RECONCILE_MS, TREASURY_ADDRESS } from '@/lib/config';
import { nowMs } from '@/lib/game/clock';
import { gameReducer } from '@/lib/game/reducer';
import {
  goblinLevel,
  piggyLamports as visiblePiggy,
  sceneFor,
  tapsRequired,
  toBig,
  unlockFeeLamports,
} from '@/lib/game/rules';
import { client } from '@/lib/solana/client';
import { payUnlockFee } from '@/lib/solana/split';
import { deriveVault } from '@/lib/solana/vault';
import { createSave, loadSave, writeSave } from '@/lib/storage/save';
import type { DepositRecord, GameAction, GameSave, SavePercent } from '@/lib/types';
import { useVault } from './useVault';

type InternalAction = GameAction | { type: '__LOAD'; save: GameSave | null };

function rootReducer(state: GameSave | null, action: InternalAction): GameSave | null {
  if (action.type === '__LOAD') return action.save;
  return state ? gameReducer(state, action) : state;
}

/**
 * Estado del juego por wallet: carga/guarda en localStorage (solo en el navegador),
 * reconcilia con el saldo on-chain del chanchito al abrir, cada 30 s, tras "+1 día" y al cambiar el saldo.
 */
export function useGame() {
  const connected = useConnectedWallet(client);
  const owner = connected?.account.address ?? null;
  const { vault, lamports: vaultLamports, refresh: refreshVault } = useVault();
  const [state, dispatch] = useReducer(rootReducer, null);
  const [realNow, setRealNow] = useState(0); // 0 = aún no montado (evita Date.now() en el render del servidor)
  const [feeBusy, setFeeBusy] = useState(false);
  const [feeError, setFeeError] = useState<string | null>(null);

  // Cargar (o crear) la partida de esta wallet.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!owner) {
        dispatch({ type: '__LOAD', save: null });
        return;
      }
      const vaultAddress = await deriveVault(address(owner));
      if (cancelled) return;
      const loaded = loadSave(owner) ?? createSave(owner, vaultAddress, Date.now());
      dispatch({ type: '__LOAD', save: { ...loaded, vaultAddress } });
    })();
    return () => {
      cancelled = true;
    };
  }, [owner]);

  const save = state && state.owner === owner ? state : null;

  // Guardar cada cambio.
  useEffect(() => {
    if (save) writeSave(save);
  }, [save]);

  // Reloj real: al montar, cada 30 s y al volver a la pestaña.
  useEffect(() => {
    const tick = () => setRealNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, RECONCILE_MS);
    const onVisible = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const loadedOwner = save?.owner ?? null;
  const offset = save?.clock.demoOffsetMs ?? 0;

  // RECONCILE: olla vencida → se libera; nivel 4 → robo.
  useEffect(() => {
    if (!loadedOwner || vaultLamports === null || !realNow) return;
    dispatch({ type: 'RECONCILE', now: nowMs(offset, realNow), vaultLamports });
  }, [loadedOwner, offset, vaultLamports, realNow]);

  // Depósitos confirmados antes de que cargue la partida: se aplican al cargar.
  const pending = useRef<DepositRecord[]>([]);
  useEffect(() => {
    if (!loadedOwner) return;
    for (const d of pending.current.splice(0)) dispatch({ type: 'DEPOSIT_CONFIRMED', deposit: d });
  }, [loadedOwner]);

  const virtualNow = () => nowMs(offset);

  const depositConfirmed = useCallback(
    (d: DepositRecord) => {
      const deposit = { ...d, at: nowMs(offset) }; // `at` en el reloj virtual
      if (loadedOwner) dispatch({ type: 'DEPOSIT_CONFIRMED', deposit });
      else pending.current.push(deposit);
    },
    [loadedOwner, offset],
  );

  /** Rescate pagando la penalización del 1 %: primero se firma la transferencia, luego se libera la olla. */
  const lockedLamports = save?.pot.lockedLamports ?? '0';
  const redeemWithFee = useCallback(async () => {
    if (!loadedOwner || feeBusy) return;
    setFeeBusy(true);
    setFeeError(null);
    try {
      await payUnlockFee(unlockFeeLamports(toBig(lockedLamports)));
      dispatch({ type: 'REDEEM_UNLOCK', now: nowMs(offset), by: 'fee' });
    } catch (e) {
      console.error('[goblincash] rescate con penalización', e);
      setFeeError(e instanceof Error ? e.message : 'No se pudo pagar la penalización.');
    } finally {
      setFeeBusy(false);
    }
  }, [loadedOwner, feeBusy, lockedLamports, offset]);

  const now = realNow ? nowMs(offset, realNow) : 0;
  const level = save && now ? goblinLevel(save.goblins.lastVisitAt, now) : 0;
  const scene = sceneFor(save?.goblins.scene, level); // duendes y toques del día actual

  return {
    save,
    level,
    tapsNeeded: tapsRequired(level), // toques por duende
    scene,
    piggyLamports: save && vaultLamports !== null ? visiblePiggy(vaultLamports, save) : null,
    dispatch: dispatch as (action: GameAction) => void,
    // extras para la UI
    ready: save !== null,
    owner,
    now,
    vault,
    vaultLamports,
    refreshVault,
    tapGoblin: (goblin: number) => dispatch({ type: 'TAP_GOBLIN', now: virtualNow(), goblin }),
    redeem: () => dispatch({ type: 'REDEEM_UNLOCK', now: virtualNow(), by: 'coins' }),
    redeemWithFee,
    /** true si hay una tesorería configurada en .env.local (NEXT_PUBLIC_TREASURY_ADDRESS). */
    feeAvailable: Boolean(TREASURY_ADDRESS),
    feeBusy,
    feeError,
    addDay: () => dispatch({ type: 'DEMO_ADD_DAY', now: virtualNow() }), // salta al siguiente día clave
    resetDemo: () => dispatch({ type: 'RESET_DEMO', now: Date.now() }),
    setPercent: (percent: SavePercent) => dispatch({ type: 'SET_PERCENT', percent }),
    /** Pantalla obligatoria de meta + porcentaje. */
    setGoal: (goalLamports: string, percent: SavePercent) => dispatch({ type: 'SET_GOAL', goalLamports, percent }),
    /** '' = el resto vuelve a la cuenta principal (wallet conectada). */
    setSpendingAddress: (address: string) => dispatch({ type: 'SET_SPENDING_ADDRESS', address }),
    depositConfirmed,
  };
}
