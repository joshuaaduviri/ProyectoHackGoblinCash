'use client';

import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { crackStage, goblinReward, scareReward } from '@/lib/game/rules';
import { formatSol } from '@/lib/solana/split';
import type { GameEvent, GoblinLevel, GoblinScene } from '@/lib/types';

// ── Escena (viewBox 0 0 400 260) ─────────────────────────────────────────────
const PIG = { x: 125, y: 92, w: 150, h: 123 }; // la ranura queda cerca de (200, 124)
const LADDER = { bottom: { x: 118, y: 238 }, top: { x: 194, y: 124 } };
const onLadder = (t: number) => ({
  x: LADDER.bottom.x + (LADDER.top.x - LADDER.bottom.x) * t,
  y: LADDER.bottom.y + (LADDER.top.y - LADDER.bottom.y) * t,
});

type Spot = { x: number; y: number; h: number; side: 'left' | 'right'; idle: 'gc-peek' | 'gc-bob' | 'gc-climb' };

/** Dónde se para cada duende (pies en x,y) según el día. */
const SPOTS: Record<1 | 2 | 3, Spot[]> = {
  // Día 1: escondidos detrás de los arbustos, pequeños, mirando de lejos
  1: [
    { x: 40, y: 190, h: 46, side: 'left', idle: 'gc-peek' },
    { x: 362, y: 188, h: 46, side: 'right', idle: 'gc-peek' },
    { x: 98, y: 174, h: 32, side: 'left', idle: 'gc-peek' },
  ],
  // Día 2: fuera del escondite, rodeando al chanchito
  2: [
    { x: 126, y: 238, h: 62, side: 'left', idle: 'gc-bob' },
    { x: 290, y: 236, h: 62, side: 'right', idle: 'gc-bob' },
    { x: 208, y: 256, h: 56, side: 'right', idle: 'gc-bob' },
  ],
  // Día 3: trepando la escalera hacia la ranura (+1 esperando abajo)
  3: [
    { ...onLadder(0.18), h: 50, side: 'left', idle: 'gc-climb' },
    { ...onLadder(0.5), h: 50, side: 'left', idle: 'gc-climb' },
    { ...onLadder(0.82), h: 50, side: 'left', idle: 'gc-climb' },
    { x: 292, y: 248, h: 54, side: 'right', idle: 'gc-bob' },
  ],
};

const DAY_LABEL: Record<GoblinLevel, { title: string; text: string; tone: string }> = {
  0: { title: 'Día 0 · A salvo', text: 'Tu chanchito está tranquilo. No hay duendes cerca.', tone: 'bg-emerald-100 text-emerald-800' },
  1: { title: 'Día 1 · Vigilando de lejos', text: 'Unos duendecitos espían desde los arbustos…', tone: 'bg-lime-100 text-lime-800' },
  2: { title: 'Día 2 · Acercándose', text: 'Salieron del escondite y rodean al chanchito.', tone: 'bg-amber-100 text-amber-800' },
  3: { title: 'Día 3 · ¡Escalera!', text: '¡Alerta máxima! Trepan hacia la ranura del ahorro.', tone: 'bg-red-100 text-red-700' },
  4: { title: 'Día 4 · Robo', text: 'Los duendes se llevaron el ahorro a la Olla de Oro.', tone: 'bg-zinc-800 text-amber-300' },
};

const SKY: Record<GoblinLevel, [string, string]> = {
  0: ['#bfe3f7', '#fdeab0'],
  1: ['#c9e6f2', '#fbe39a'],
  2: ['#fde68a', '#fed7aa'],
  3: ['#fca5a5', '#fde68a'],
  4: ['#312e81', '#7c3aed'],
};

/** Último evento de `type` que apareció DESPUÉS de montar (no se repite al recargar). Se oculta solo a los `ms`. */
function useFreshEvent<K extends GameEvent['type']>(events: GameEvent[], type: K, ms: number) {
  const latest = events[0]?.type === type ? (events[0] as Extract<GameEvent, { type: K }>) : null;
  const [initialAt] = useState(latest?.at ?? null);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const fresh = latest && latest.at !== initialAt && latest.at !== dismissedAt ? latest : null;
  const freshAt = fresh?.at ?? null;
  useEffect(() => {
    if (freshAt === null) return;
    const t = setTimeout(() => setDismissedAt(freshAt), ms);
    return () => clearTimeout(t);
  }, [freshAt, ms]);
  return [fresh, () => freshAt !== null && setDismissedAt(freshAt)] as const;
}

function Bush({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} pointerEvents="none">
      <ellipse cx="0" cy="22" rx="52" ry="8" fill="#000" opacity="0.08" />
      <circle cx="-26" cy="4" r="20" fill="#4ade80" stroke="#15803d" strokeWidth="3" />
      <circle cx="24" cy="4" r="20" fill="#4ade80" stroke="#15803d" strokeWidth="3" />
      <circle cx="0" cy="-8" r="24" fill="#86efac" stroke="#15803d" strokeWidth="3" />
      <rect x="-44" y="4" width="88" height="20" rx="10" fill="#4ade80" />
      <circle cx="-8" cy="-14" r="3" fill="#f472b6" />
      <circle cx="14" cy="-2" r="3" fill="#f472b6" />
    </g>
  );
}

function Ladder() {
  const { bottom: b, top: t } = LADDER;
  const dx = t.x - b.x;
  const dy = t.y - b.y;
  const len = Math.hypot(dx, dy);
  const nx = (-dy / len) * 11; // separación entre rieles
  const ny = (dx / len) * 11;
  const rungs = [0.1, 0.26, 0.42, 0.58, 0.74, 0.9].map((k) => onLadder(k));
  return (
    <g pointerEvents="none" stroke="#92400e" strokeLinecap="round">
      <line x1={b.x - nx} y1={b.y - ny} x2={t.x - nx} y2={t.y - ny} strokeWidth="6" />
      <line x1={b.x + nx} y1={b.y + ny} x2={t.x + nx} y2={t.y + ny} strokeWidth="6" />
      {rungs.map((r, i) => (
        <line key={i} x1={r.x - nx} y1={r.y - ny} x2={r.x + nx} y2={r.y + ny} strokeWidth="4" stroke="#b45309" />
      ))}
    </g>
  );
}

function Goblin(props: {
  spot: Spot;
  index: number;
  hits: number;
  need: number;
  gone: boolean;
  hitKey: number;
  reward: number;
  onTap: (i: number) => void;
}) {
  const { spot, index, hits, need, gone, hitKey } = props;
  const w = spot.h * (120 / 140);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      props.onTap(index);
    }
  };
  return (
    <g transform={`translate(${spot.x} ${spot.y})`}>
      {gone ? (
        <>
          <g className={`gc-sprite gc-run-${spot.side}`}>
            <image href="/art/duende.svg" x={-w / 2} y={-spot.h} width={w} height={spot.h} />
          </g>
          <text x="0" y={-spot.h - 6} textAnchor="middle" className="gc-float" fontSize="16" fontWeight="800" fill="#b45309">
            +{props.reward} 🪙
          </text>
        </>
      ) : (
        <g
          role="button"
          tabIndex={0}
          aria-label={`Duende ${index + 1}: ${hits} de ${need} toques`}
          onClick={() => props.onTap(index)}
          onKeyDown={onKey}
          className="cursor-pointer outline-none"
          style={{ WebkitTapHighlightColor: 'transparent' }}
        >
          {/* área de toque generosa */}
          <rect x={-w / 2 - 8} y={-spot.h - 14} width={w + 16} height={spot.h + 18} fill="transparent" />
          <g className={`gc-sprite ${spot.idle}`}>
            <g key={hitKey} className={`gc-sprite ${hitKey ? 'gc-hit' : ''}`}>
              <image href="/art/duende.svg" x={-w / 2} y={-spot.h} width={w} height={spot.h} />
              {hitKey > 0 && (
                <text x={w / 2 - 2} y={-spot.h + 8} fontSize="14" fontWeight="800" fill="#dc2626">
                  ¡!
                </text>
              )}
            </g>
          </g>
          {/* mini barra de susto: un punto por toque necesario */}
          <g transform={`translate(0 ${-spot.h - 8})`}>
            <rect x={-need * 6 - 3} y="-5" width={need * 12 + 6} height="10" rx="5" fill="#fff" opacity="0.9" />
            {Array.from({ length: need }, (_, k) => (
              <circle key={k} cx={-need * 6 + 6 + k * 12} cy="0" r="3.5" fill={k < hits ? '#dc2626' : '#d4d4d8'} />
            ))}
          </g>
        </g>
      )}
    </g>
  );
}

export function GoblinTrack(props: {
  level: GoblinLevel;
  scene: GoblinScene;
  tapsNeeded: number;
  streak: number;
  piggyStage: 0 | 1 | 2 | 3 | 4;
  /** Día real de inactividad (5, 8, 12... 30). Opcional: solo cambia el texto de la etiqueta. */
  realDay?: number;
  events: GameEvent[];
  onTap: (goblin: number) => void;
}) {
  const { level, scene, tapsNeeded } = props;
  const skyId = `gc-sky-${useId().replace(/:/g, "")}`;
  const [hitKeys, setHitKeys] = useState<Record<number, number>>({});
  const [justScared, setJustScared] = useState<Record<string, boolean>>({}); // `${level}:${i}` → mostrar la huida
  const [robbery, dismissRobbery] = useFreshEvent(props.events, 'ROBBED', 7000);
  const [cleared, dismissCleared] = useFreshEvent(props.events, 'SCARED', 3500);
  const [emptyRaid, dismissEmptyRaid] = useFreshEvent(props.events, 'EMPTY_RAID', 6000);

  const active = level >= 1 && level <= 3;
  const spots = active ? SPOTS[level as 1 | 2 | 3] : [];
  const showDay: GoblinLevel = robbery || emptyRaid ? 4 : level;
  const label =
    emptyRaid && !robbery
      ? { title: 'Día 30 · Chanchito vacío', text: 'Los duendes llegaron y no encontraron nada que llevarse.', tone: 'bg-zinc-200 text-zinc-800' }
      : DAY_LABEL[showDay];
  const [skyTop, skyBottom] = SKY[showDay];
  const reward = goblinReward(level);
  // Carpa y picos desde el día 20; grietas desde el día 24. Sin realDay (demo antiguo) se muestran en el nivel 3.
  const tentsOn = level === 3 && (props.realDay === undefined || props.realDay >= 20);
  const cracks = props.realDay === undefined ? (level === 3 ? 1 : 0) : crackStage(props.realDay);
  const left = spots.filter((_, i) => (scene.hits[i] ?? 0) < tapsNeeded).length;
  const title = props.realDay && level >= 1 && !robbery ? label.title.replace(/^Día \d+/, `Día ${props.realDay}`) : label.title;

  const tap = (i: number) => {
    if (!active || (scene.hits[i] ?? 0) >= tapsNeeded) return;
    setHitKeys((k) => ({ ...k, [i]: (k[i] ?? 0) + 1 }));
    if ((scene.hits[i] ?? 0) + 1 >= tapsNeeded) setJustScared((s) => ({ ...s, [`${level}:${i}`]: true }));
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(12);
    props.onTap(i);
  };

  return (
    <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-zinc-100">
      <div className="flex items-center justify-between gap-2 px-5 pt-4">
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${label.tone}`}>{title}</span>
        <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-medium text-orange-700">🔥 Racha {props.streak}</span>
      </div>
      <p className="px-5 pt-1.5 text-sm text-zinc-600">{label.text}</p>

      <div className="relative mt-3">
        <svg viewBox="0 0 400 260" className="block h-auto w-full select-none touch-manipulation" role="group" aria-label="Escena del chanchito">
          <defs>
            <linearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={skyTop} />
              <stop offset="1" stopColor={skyBottom} />
            </linearGradient>
          </defs>
          <rect width="400" height="260" fill={`url(#${skyId})`} />
          {/* sol / luna */}
          {showDay === 4 ? (
            <circle cx="346" cy="40" r="18" fill="#fde68a" opacity="0.9" />
          ) : (
            <circle cx="346" cy="40" r="22" fill="#fde047" stroke="#facc15" strokeWidth="4" />
          )}
          {showDay >= 2 && showDay < 4 && (
            <g fill="#fff" opacity="0.85">
              <ellipse cx="300" cy="46" rx="34" ry="12" />
              <ellipse cx="322" cy="38" rx="22" ry="12" />
            </g>
          )}
          {/* colinas */}
          <path d="M0 196 Q120 168 230 186 T400 180 L400 260 L0 260 Z" fill="#bbf7d0" />
          <path d="M0 222 Q200 200 400 222 L400 260 L0 260 Z" fill="#86efac" />

          {robbery ? (
            // ── Día 4: se llevan el ahorro a la Olla de Oro ──
            <g>
              <image href="/art/chanchito-0.svg" x={70} y={PIG.y + 10} width={PIG.w * 0.85} height={PIG.h * 0.85} />
              <text x="140" y="96" fontSize="22">😢</text>
              <ellipse cx="335" cy="214" rx="56" ry="20" fill="#fde047" className="gc-glow" />
              <image href="/art/olla.svg" x={282} y={140} width={106} height={90} />
              {[0, 1, 2].map((i) => (
                <g key={i} transform={`translate(${120 + i * 26} ${246 - (i % 2) * 8})`}>
                  <g className="gc-sprite gc-carry" style={{ animationDelay: `${i * 0.25}s` }}>
                    <image href="/art/duende.svg" x={-21} y={-50} width={43} height={50} />
                    <circle cx="20" cy="-30" r="11" fill="#fbbf24" stroke="#b45309" strokeWidth="2.5" />
                    <text x="20" y="-26" fontSize="11" textAnchor="middle" fontWeight="800" fill="#78350f">$</text>
                  </g>
                </g>
              ))}
            </g>
          ) : emptyRaid ? (
            // ── Día 30 con el chanchito vacío: los duendes no se llevan nada ──
            <g>
              <image href="/art/chanchito-0.svg" x={PIG.x} y={PIG.y} width={PIG.w} height={PIG.h} />
              <text x="190" y="84" fontSize="22">🫗</text>
              {[0, 1, 2].map((i) => (
                <g key={i} transform={`translate(${70 + i * 130} ${244 - (i % 2) * 6})`}>
                  <g className="gc-sprite gc-bob" style={{ animationDelay: `${i * 0.2}s` }}>
                    <image href="/art/duende.svg" x={-21} y={-50} width={43} height={50} />
                  </g>
                  <text x="0" y="-56" textAnchor="middle" fontSize="16">😠</text>
                </g>
              ))}
            </g>
          ) : (
            <>
              {/* chanchito */}
              <g className={level === 3 ? 'gc-sprite gc-hit' : ''}>
                <image href={`/art/chanchito-${props.piggyStage}.svg`} x={PIG.x} y={PIG.y} width={PIG.w} height={PIG.h} />
              </g>
              {/* grietas: dependen de los días sin entrar (24 → 1, 27 → 2, 29 → 3) */}
              {cracks >= 1 && (
                <g pointerEvents="none" stroke="#7f1d1d" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M190 100 l8 14 -9 10 10 14" />
                  {cracks >= 2 && <path d="M224 104 l-7 12 8 9 -6 14" />}
                  {cracks >= 3 && <path d="M160 130 l12 6 -4 10 12 6" />}
                </g>
              )}
              {/* día 3: carpa de campaña y picos sobre el chanchito */}
              {tentsOn && (
                <g pointerEvents="none">
                  <polygon points="128,98 150,72 172,98" fill="#f97316" stroke="#9a3412" strokeWidth="3" strokeLinejoin="round" />
                  <polygon points="144,98 150,84 156,98" fill="#7c2d12" />
                  <g className="gc-bob">
                    <line x1="236" y1="124" x2="252" y2="98" stroke="#92400e" strokeWidth="4" strokeLinecap="round" />
                    <path d="M243 96 Q252 90 262 100" stroke="#52525b" strokeWidth="4" fill="none" strokeLinecap="round" />
                  </g>
                </g>
              )}
              {/* día 3: escalera apoyada en el chanchito, hasta la ranura */}
              {level === 3 && <Ladder />}
              {level === 0 && (
                <g fontSize="16" className="gc-bob">
                  <text x="176" y="88">💗</text>
                  <text x="214" y="80">✨</text>
                </g>
              )}
              {level === 2 && <text x="272" y="110" fontSize="18">💦</text>}
              {level === 3 && (
                <g transform="translate(262 82)">
                  <circle r="15" fill="#dc2626" className="gc-glow" />
                  <text y="6" textAnchor="middle" fontSize="18" fontWeight="900" fill="#fff">!</text>
                </g>
              )}

              {/* duendes individuales */}
              {spots.map((spot, i) => {
                const hits = scene.hits[i] ?? 0;
                const gone = hits >= tapsNeeded;
                if (gone && !justScared[`${level}:${i}`]) return null; // ya se fue (al recargar no se repite la huida)
                return (
                  <Goblin
                    key={`${level}-${i}`}
                    spot={spot}
                    index={i}
                    hits={hits}
                    need={tapsNeeded}
                    gone={gone}
                    hitKey={hitKeys[i] ?? 0}
                    reward={reward}
                    onTap={tap}
                  />
                );
              })}

              {/* arbustos al frente: tapan a los duendes del día 1 */}
              <Bush x={44} y={206} />
              <Bush x={358} y={204} />
              <Bush x={98} y={186} s={0.6} />
            </>
          )}
        </svg>

        {/* Mensajes sobre la escena */}
        {robbery && (
          <div className="absolute inset-x-3 top-3 rounded-2xl bg-zinc-900/90 p-3 text-center text-sm text-white shadow-lg">
            <p className="font-semibold text-amber-300">¡Robo! Se llevaron {formatSol(BigInt(Math.trunc(Number(robbery.lockedLamports ?? 0))))} SOL a la Olla de Oro</p>
            <p className="text-xs text-zinc-300">Queda bloqueado para evitar gastos impulsivos. Rescátalo con monedas.</p>
            <button type="button" onClick={dismissRobbery} className="mt-1 text-xs underline">
              Entendido
            </button>
          </div>
        )}
        {emptyRaid && !robbery && (
          <div className="absolute inset-x-3 top-3 rounded-2xl bg-zinc-900/90 p-3 text-center text-sm text-white shadow-lg">
            <p className="font-semibold text-amber-300">Los duendes llegaron y tu chanchito estaba vacío</p>
            <p className="text-xs text-zinc-300">No se llevaron nada, pero tu racha volvió a 0. Deposita para tener algo que proteger.</p>
            <button type="button" onClick={dismissEmptyRaid} className="mt-1 text-xs underline">
              Entendido
            </button>
          </div>
        )}
        {cleared && !robbery && (
          <button
            type="button"
            onClick={dismissCleared}
            className="gc-pop absolute inset-x-6 top-4 rounded-2xl bg-emerald-600/95 p-3 text-center text-white shadow-lg"
          >
            <p className="text-lg font-bold">¡Chanchito a salvo! 🎉</p>
            <p className="text-sm">
              +{cleared.coins} monedas (incluye bono +{scareReward(cleared.level)}) · 🔥 racha {props.streak}
            </p>
          </button>
        )}
      </div>

      <div className="px-5 py-4 text-sm">
        {active ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-zinc-800">
              👆 Toca cada duende {tapsNeeded} veces · quedan {left}
            </span>
            <span className="text-amber-700">
              +{reward} c/u · bono +{scareReward(level)} al limpiar
            </span>
          </div>
        ) : (
          <p className="text-zinc-500">
            Cada día sin cuidarlo, los duendes se acercan. Usa “Modo Demo: +1 día” para verlo en vivo.
          </p>
        )}
      </div>
    </section>
  );
}
