# Goblin Cash — Arquitectura técnica del MVP

Nov 28, 2026 · @Joshua

## Resumen y decisiones clave

Goblin Cash es una PWA en Next.js 16 donde la wallet Phantom conectada firma **una sola transacción en Devnet con dos transferencias del System Program**: (100−X)% a la billetera disponible y X% al chanchito. Todo el juego (duendes, racha, monedas, Olla de Oro) corre en el navegador con `localStorage`, sin pedir firmas.

| Decisión | Elección para el MVP | Por qué |
| --- | --- | --- |
| Librerías Solana | `@solana/kit` 8.6 + `@solana/kit-plugin-wallet` 0.23 + `@solana/react` 8.6 (Phantom se detecta por Wallet Standard) | La doc oficial de Solana marca `@solana/wallet-adapter-*` y web3.js v1 como reemplazados. Hoy `npm i @solana/web3.js` instala la 3.x, que choca con wallet-adapter 0.15.40 (exige `^1.99.0`). La guía del hackathon sugiere Kit / Wallet Standard. |
| Bóveda (chanchito) | Dirección derivada con `createAddressWithSeed(wallet, "goblincash-v1", System Program)` | Sin programa Anchor ni clave secreta en el frontend. Una por usuario, se lee desde cualquier navegador y solo la wallet del usuario puede retirar (TransferSolWithSeed). |
| Quién firma | La wallet conectada: es la cuenta donde llega el ingreso y paga la comisión | El usuario es siempre el mismo. La billetera disponible es otra dirección suya (p. ej., la Cuenta 2 de Phantom). |
| Regla de la Olla de Oro | Ambas: se libera sola a los 3 días virtuales, o antes canjeando 40 monedas | El canje anticipado cumple el "al menos un canje funcional" del documento; el contador es el respaldo. |
| Estado del juego | JSON por wallet en `localStorage`; el saldo del chanchito se lee on-chain | Cero backend y cero firmas por tap; el dinero sigue siendo verificable. |
| PWA | `app/manifest.ts` + íconos, sin service worker obligatorio | La guía de Next.js indica que basta manifest válido + HTTPS para instalar. |
| Supabase | Fuera del MVP | Elegiste solo `localStorage`; queda en hoja de ruta (es el track de soporte). |

"Automático" en el MVP significa un toque: el % ya está elegido y la app arma la división. Separar sin firma del usuario exige un programa propio, y eso va a la hoja de ruta.

### Cómo cubre la matriz del documento

La matriz es la referencia interna de mentoría; la rúbrica oficial se confirma en el dashboard.

| Criterio (peso) | Qué lo demuestra en Goblin Cash |
| --- | --- |
| Problema real (20%) | Jóvenes en Bolivia que no sostienen el ahorro: el % se separa en el mismo momento del ingreso. |
| Innovación (15%) | Duendes que acechan el ahorro y una Olla de Oro que bloquea el gasto impulsivo, con arte 100% original. |
| Solana (20%) | Una transacción atómica con 2 transferencias, bóveda nativa derivada y firma abierta en Explorer. |
| Viabilidad (20%) | Sin programa propio ni backend; 3 módulos con dueños separados. |
| Experiencia de usuario (10%) | Español, 3 pantallas, estilo Meru, % elegido con un toque. |
| Sostenibilidad (5%) | Monedas = puntos de fidelidad sin valor monetario ni conversión BOB/USDC, como exige el documento. |
| Demostración (10%) | El botón "Modo Demo: +1 día" recorre duendes, tap-tap, robo y desbloqueo en unos 30 s. |

Reglas del documento que el diseño respeta: solo Devnet, wallets de desarrollo separadas, nunca frases semilla, keypairs ni claves en GitHub o chats, `.env.example` sin secretos, repositorio público, prueba desde un segundo navegador y README de 5 bloques con declaración de uso de IA. Ojo: el documento advierte que una web adaptable no necesariamente califica al track Solana Mobile, así que la PWA apunta a Solana Global y al premio local.

## 1. Diagrama de arquitectura

Solo dos cosas viven on-chain: la transacción dividida (con su firma) y el saldo del chanchito. Todo lo demás es estado local del navegador.

```mermaid
flowchart LR
  U([Usuario])
  subgraph PWA["PWA Goblin Cash · Next.js 16"]
    UI["UI: chanchito · duendes · olla · depositar"]
    GAME["Motor del juego<br/>reducer puro + reloj virtual"]
    SOL["Capa Solana<br/>@solana/kit + kit-plugin-wallet"]
    LS[("localStorage<br/>goblincash:v1:wallet")]
  end
  PH["Phantom<br/>Testnet Mode: Devnet"]
  RPC["RPC Devnet<br/>api.devnet.solana.com"]
  subgraph DEVNET["Solana Devnet"]
    SP["System Program<br/>1 tx = 2 Transfer"]
    DISP["Billetera disponible<br/>(100-X)%"]
    VAULT["Chanchito<br/>dirección derivada con seed<br/>X%"]
  end
  EXP["Solana Explorer<br/>?cluster=devnet"]

  U -->|"tap-tap · +1 día"| UI
  UI <--> GAME
  GAME <-->|"guardar / cargar JSON"| LS
  UI -->|"monto + %"| SOL
  SOL -->|"pide firma"| PH
  PH -->|"tx firmada"| SOL
  SOL -->|"sendTransaction"| RPC
  RPC --> SP
  SP --> DISP
  SP --> VAULT
  RPC -->|"getBalance · getTransaction"| SOL
  SOL -->|"depósito confirmado: +10 monedas"| GAME
  UI -->|"abre la firma"| EXP
  EXP -.->|"lee la cadena"| DEVNET
```

En un navegador nuevo el juego arranca vacío, pero al conectar la misma wallet el chanchito muestra el mismo saldo, porque la bóveda se deriva de la dirección y se lee de Devnet. Este bloque Mermaid se copia tal cual al README de GitHub, que lo renderiza.

## 2. Estructura de carpetas y archivos

Cada archivo tiene un solo dueño (A, B o C), así nadie edita el archivo de otro. Los dos archivos de contrato (`types.ts` y `config.ts`) se escriben primero y quedan congelados.

| Persona | Rol (según el documento) | Responde por |
| --- | --- | --- |
| A | Solana / On-Chain + despliegue | Wallet, transacción dividida, bóveda, verificación, `package.json`, Vercel |
| B | Motor del juego + Producto y Pitch | Reglas, reducer, `localStorage`, Modo Demo, README, video |
| C | Frontend y Diseño UI | Pantallas, arte original, animaciones, PWA |

```text
goblin-cash/
├── .env.example                  A  variables públicas, sin secretos
├── .gitignore                    A  incluye .env*.local
├── next.config.ts                A  cabeceras de seguridad
├── package.json                  A  única persona que instala dependencias
├── tsconfig.json                 A  "target": "ES2020" o superior (bigint)
├── README.md                     B  5 bloques del documento
├── public/
│   ├── icons/                    C  icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png
│   └── art/                      C  SVG originales: chanchito-0..4, duende, olla
└── src/
    ├── app/
    │   ├── layout.tsx            C  fuentes, <Providers>, metadata, themeColor
    │   ├── manifest.ts           C  manifest de la PWA
    │   ├── providers.tsx         A  cliente Kit + ClientProvider ("use client")
    │   ├── page.tsx              C  Inicio: chanchito, duendes, olla, botón Depositar
    │   ├── depositar/page.tsx    A  flujo de ingreso dividido
    │   ├── ajustes/page.tsx      C  % de ahorro y billetera disponible
    │   └── historial/page.tsx    C  firmas con link a Explorer (prioridad 2)
    ├── lib/
    │   ├── types.ts              B  CONTRATO compartido (sección 3), congelado
    │   ├── config.ts             B  CONTRATO: constantes del juego y de red, congelado
    │   ├── solana/
    │   │   ├── client.ts         A  createClient().use(walletSigner).use(solanaRpc)
    │   │   ├── vault.ts          A  deriveVault(), getVaultLamports()
    │   │   ├── split.ts          A  solToLamports(), splitLamports(), buildSplitInstructions()
    │   │   ├── verify.ts         A  verifySplitTx(firma)
    │   │   └── explorer.ts       A  explorerTxUrl(), explorerAddressUrl()
    │   ├── game/
    │   │   ├── clock.ts          B  nowMs(demoOffsetMs)
    │   │   ├── rules.ts          B  goblinLevel(), tapsRequired(), scareReward(), piggyLamports()
    │   │   ├── reducer.ts        B  gameReducer(state, action)
    │   │   └── rules.test.ts     B  pruebas con vitest (opcional)
    │   └── storage/
    │       └── save.ts           B  loadSave(), writeSave(), resetSave()
    ├── hooks/
    │   ├── useGame.ts            B  reducer + persistencia + reconcile
    │   ├── useVault.ts           A  saldo del chanchito (cada 15 s y tras cada depósito)
    │   └── useSplitDeposit.ts    A  idle → firmando → confirmando → verificado | error
    └── components/
        ├── wallet/ConnectButton.tsx   A
        ├── deposit/DepositForm.tsx    A  (C le da estilo al final)
        ├── deposit/TxResult.tsx       A  montos + link a Explorer
        ├── piggy/Piggy.tsx            C  5 etapas de llenado
        ├── goblins/GoblinTrack.tsx    C  duendes nivel 0–4 + tap-tap
        ├── pot/GoldPot.tsx            C  bloqueo, cuenta regresiva, canje
        ├── demo/DemoPanel.tsx         B  "Modo Demo: +1 día" y reiniciar
        └── ui/                        C  Button, Card, Sheet, Toast
```

### Contratos entre personas

Las pantallas de C consumen hooks de A y B. Mientras un hook no exista, quien lo consume usa un mock con la misma forma.

| Hook | Lo escribe | Lo consume | Devuelve |
| --- | --- | --- | --- |
| `useGame()` | B | C (inicio, olla), A (sumar monedas al confirmar) | `{ save, level, tapsNeeded, piggyLamports, dispatch }` |
| `useVault()` | A | C (chanchito), B (reconcile) | `{ vault: Address \| null, lamports: bigint \| null, refresh() }` |
| `useSplitDeposit()` | A | `DepositForm` | `{ status, result, error, send(amountSol, percent) }` |

Flujo de Git: ramas `feat/solana`, `feat/game` y `feat/ui`, PR a `main` cada hora. Cambiar `types.ts` o `config.ts` requiere avisar al grupo antes.

## 3. Modelo de datos y máquina de estados

El juego se guarda como un JSON por wallet en `localStorage`, con la clave `goblincash:v1:<dirección>`. El nivel de los duendes no se guarda: se calcula con el reloj virtual (`Date.now() + demoOffsetMs`), y el saldo del chanchito siempre sale de Devnet.

### Reglas y números

| Parámetro | Valor | Efecto |
| --- | --- | --- |
| Nivel de duendes | `min(floor((ahora − lastVisitAt) / 1 día), 4)` | 0 calma · 1 asoman · 2 se acercan · 3 junto al chanchito · 4 robo |
| Toques para espantar | nivel × 3 | 3, 6 o 9 taps |
| Recompensa por espantar | 10 × (4 − nivel) | 30, 20 o 10 monedas: premia entrar temprano |
| Recompensa por depósito confirmado | 10 monedas | Une la acción on-chain con el premio, como pide el flujo del documento |
| Robo | al llegar a nivel 4 | El ahorro visible pasa a la Olla de Oro, racha = 0, duendes vuelven a 0 |
| Bloqueo de la olla | 3 días virtuales | Se libera sola al cumplirse |
| Desbloqueo anticipado | 40 monedas | Canje funcional del MVP |
| "Modo Demo: +1 día" | `demoOffsetMs += 86 400 000` | Avanza el reloj virtual y vuelve a evaluar todo |

Probamos estas reglas con un reducer de prueba: con un depósito (+10) y un tap-tap en nivel 1 (+30) se llega a 40 monedas justo antes del robo, así que el canje se puede mostrar en la misma demo.

### Duendes

```mermaid
stateDiagram-v2
  direction LR
  N0: Nivel 0 · calma
  N1: Nivel 1 · asoman (3 taps)
  N2: Nivel 2 · se acercan (6 taps)
  N3: Nivel 3 · junto al chanchito (9 taps)
  N4: Nivel 4 · robo
  [*] --> N0
  N0 --> N1: +1 día sin entrar
  N1 --> N2: +1 día
  N2 --> N3: +1 día
  N3 --> N4: +1 día
  N1 --> N0: tap-tap, +30 monedas, racha +1
  N2 --> N0: tap-tap, +20 monedas, racha +1
  N3 --> N0: tap-tap, +10 monedas, racha +1
  N4 --> N0: se llevan el ahorro a la olla, racha 0
```

### Olla de Oro

```mermaid
stateDiagram-v2
  direction LR
  VACIA: Vacía · se puede retirar
  BLOQ: Bloqueada · 3 días
  [*] --> VACIA
  VACIA --> BLOQ: robo con saldo en el chanchito
  BLOQ --> BLOQ: otro robo, suma y reinicia los 3 días
  BLOQ --> VACIA: pasan 3 días
  BLOQ --> VACIA: canje de 40 monedas
```

El chanchito muestra `saldo de la bóveda − lockedLamports`. Los SOL nunca salen de la bóveda: el bloqueo es blando (la app desactiva "Romper chanchito"). Un bloqueo duro on-chain necesita un programa con timelock y va a la hoja de ruta; decírselo al jurado suma credibilidad.

### Acciones del reducer

| Acción | Cuándo se despacha | Qué cambia |
| --- | --- | --- |
| `RECONCILE` | Al abrir la app, cada 30 s, tras "+1 día" y al cambiar el saldo | Primero libera la olla si venció; después, si el nivel es 4, ejecuta el robo |
| `SCARE_SUCCESS` | Al completar los taps en nivel 1–3 | `lastVisitAt = ahora`, racha +1, monedas según nivel |
| `DEPOSIT_CONFIRMED` | Cuando `verifySplitTx` da OK | Agrega el depósito (sin duplicar firmas), +10 monedas |
| `REDEEM_UNLOCK` | Botón "Canjear 40 monedas" | Olla vacía, −40 monedas |
| `DEMO_ADD_DAY` | Botón "Modo Demo: +1 día" | Suma un día al reloj virtual |
| `SET_PERCENT` / `SET_SPENDING_ADDRESS` | Pantalla Ajustes | Configuración del usuario |
| `RESET_DEMO` | Botón "Reiniciar demo" | Partida nueva para esa wallet |

### Contrato `src/lib/types.ts`

```ts
export type SavePercent = 5 | 10 | 20;
export type GoblinLevel = 0 | 1 | 2 | 3 | 4;
export type LamportsStr = string; // bigint serializado: JSON no admite bigint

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
  | { type: 'UNLOCKED'; at: number; by: 'time' | 'coins' };

export interface GameSave {
  version: 1;
  owner: string;              // dirección de la wallet
  vaultAddress: string;       // derivada; se guarda solo como caché
  createdAt: number;
  settings: { savePercent: SavePercent; spendingAddress: string | null; goalLamports: LamportsStr };
  clock: { demoOffsetMs: number };
  goblins: { lastVisitAt: number };
  streak: { current: number; best: number };
  coins: { balance: number; earnedTotal: number };
  pot: { status: 'EMPTY' | 'LOCKED'; lockedLamports: LamportsStr; lockedAt: number | null; unlockAt: number | null };
  deposits: DepositRecord[];  // más reciente primero, máximo 50
  events: GameEvent[];        // más reciente primero, máximo 20 (feed de la UI)
}

export type GameAction =
  | { type: 'RECONCILE'; now: number; vaultLamports: bigint }
  | { type: 'SCARE_SUCCESS'; now: number }
  | { type: 'DEPOSIT_CONFIRMED'; deposit: DepositRecord }
  | { type: 'REDEEM_UNLOCK'; now: number }
  | { type: 'DEMO_ADD_DAY' }
  | { type: 'SET_PERCENT'; percent: SavePercent }
  | { type: 'SET_SPENDING_ADDRESS'; address: string }
  | { type: 'RESET_DEMO'; now: number };
```

### Ejemplo guardado en `localStorage`

```json
{
  "version": 1,
  "owner": "<dirección de la wallet>",
  "vaultAddress": "<dirección derivada>",
  "createdAt": 1764340800000,
  "settings": { "savePercent": 10, "spendingAddress": "<Cuenta 2 de Phantom>", "goalLamports": "1000000000" },
  "clock": { "demoOffsetMs": 432000000 },
  "goblins": { "lastVisitAt": 1764772800000 },
  "streak": { "current": 0, "best": 1 },
  "coins": { "balance": 40, "earnedTotal": 40 },
  "pot": { "status": "LOCKED", "lockedLamports": "50000000", "lockedAt": 1764772800000, "unlockAt": 1765032000000 },
  "deposits": [{ "signature": "<firma>", "at": 1764340900000, "totalLamports": "500000000", "savedLamports": "50000000", "spentLamports": "450000000", "percent": 10, "spendingAddress": "<Cuenta 2>", "verified": true }],
  "events": [{ "type": "ROBBED", "at": 1764772800000, "lockedLamports": "50000000" }]
}
```

Tres cuidados: leer `localStorage` solo dentro de `useEffect` (Next.js renderiza primero en el servidor y no existe allí), envolver el `JSON.parse` en `try/catch` y empezar una partida nueva si `version` no coincide.

## 4. Flujo técnico de la transacción dividida

La app arma dos instrucciones `getTransferSolInstruction` (el equivalente en Kit de `SystemProgram.transfer`) y las manda con `client.sendTransaction([...])`. Esa función falla si el plan no cabe en **una** transacción, así que la división es atómica: llegan las dos transferencias o ninguna.

### Paquetes y versiones (verificados en npm el 28/11/2026)

| Paquete | Versión fijada | Para qué |
| --- | --- | --- |
| `next` | 16.4.6 | App Router, `app/manifest.ts` |
| `react`, `react-dom` | 19.3.1 | `@solana/kit-plugin-wallet` exige `^19.3.1` |
| `@solana/kit` | 8.6.0 | Direcciones, `createAddressWithSeed`, `lamports`, RPC |
| `@solana/kit-plugin-rpc` | 0.23.0 | `solanaRpc()`: RPC y `client.sendTransaction` |
| `@solana/kit-plugin-wallet` | 0.23.0 | `walletSigner()`: detecta Phantom por Wallet Standard; hooks en `/react` |
| `@solana/react` | 8.6.0 | `ClientProvider` y `useClient` (pide `swr` y `@tanstack/react-query`) |
| `@solana-program/system` | 0.16.0 | `getTransferSolInstruction`, `getTransferSolWithSeedInstruction` |

```bash
npx create-next-app@16.4.6 goblin-cash --ts --tailwind --eslint --app --src-dir --use-npm
cd goblin-cash
npm install react@19.3.1 react-dom@19.3.1 @solana/kit@8.6.0 @solana/kit-plugin-rpc@0.23.0 \
  @solana/kit-plugin-wallet@0.23.0 @solana/react@8.6.0 @solana-program/system@0.16.0 swr @tanstack/react-query
```

Dos trampas: no instalen `@solana/web3.js` ni `@solana/wallet-adapter-*` en este proyecto (mezclarían dos SDK), y pongan `"target": "ES2020"` o superior en `tsconfig.json` porque el código usa literales `bigint`. Comprobamos con `tsc` que las firmas de abajo compilan contra estas versiones exactas.

```bash
# .env.example (todo es público; ninguna clave secreta)
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com
NEXT_PUBLIC_DEMO_MODE=true
```

### Secuencia

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant APP as PWA (useSplitDeposit)
  participant PH as Phantom (Devnet)
  participant RPC as RPC Devnet
  participant EX as Solana Explorer
  U->>APP: Ingreso 0.5 SOL, ahorro 10%
  APP->>APP: Validar monto, porcentaje y direcciones, derivar la bóveda
  APP->>RPC: getBalance y getMinimumBalanceForRentExemption(0)
  APP->>APP: 2 transferencias: 0.45 a disponible, 0.05 a la bóveda
  APP->>PH: client.sendTransaction([ix1, ix2])
  PH-->>U: Popup con las 2 transferencias
  U->>PH: Aprobar
  PH-->>APP: Transacción firmada
  APP->>RPC: Enviar y esperar confirmed
  RPC-->>APP: Firma
  APP->>RPC: getTransaction(firma, jsonParsed)
  RPC-->>APP: meta.err nulo y 2 transferencias exactas
  APP->>APP: DEPOSIT_CONFIRMED (+10 monedas) y refrescar el chanchito
  U->>EX: Abrir la firma con cluster=devnet
```

### Contrato del módulo Solana

```ts
// src/lib/solana/client.ts
import { createClient } from '@solana/kit';
import { solanaRpc } from '@solana/kit-plugin-rpc';
import { walletSigner } from '@solana/kit-plugin-wallet';

export const client = createClient()
  .use(walletSigner({ chain: 'solana:devnet' }))
  .use(solanaRpc({ rpcUrl: process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? 'https://api.devnet.solana.com' }));

// src/lib/solana/split.ts
import { createAddressWithSeed, lamports, type Address } from '@solana/kit';
import { getTransferSolInstruction, SYSTEM_PROGRAM_ADDRESS } from '@solana-program/system';
import { client } from './client';

export const VAULT_SEED = 'goblincash-v1'; // vive en config.ts

export const deriveVault = (owner: Address) =>
  createAddressWithSeed({ baseAddress: owner, programAddress: SYSTEM_PROGRAM_ADDRESS, seed: VAULT_SEED });

export function solToLamports(input: string): bigint { // sin float; acepta "0,5" y "0.5"
  const [ent, dec = ''] = input.trim().replace(',', '.').split('.');
  if (!/^\d+$/.test(ent) || !/^\d{0,9}$/.test(dec)) throw new Error('Monto inválido');
  return BigInt(ent) * 1_000_000_000n + BigInt(dec.padEnd(9, '0'));
}

export function splitLamports(total: bigint, percent: 5 | 10 | 20) {
  const saved = (total * BigInt(percent)) / 100n; // redondea hacia abajo
  return { saved, spent: total - saved };         // saved + spent = total exacto
}

export async function sendSplitDeposit(spendingAddress: Address, total: bigint, percent: 5 | 10 | 20) {
  const payer = client.payer; // signer de la wallet conectada
  const vault = await deriveVault(payer.address);
  const { saved, spent } = splitLamports(total, percent);
  const result = await client.sendTransaction([
    getTransferSolInstruction({ source: payer, destination: spendingAddress, amount: lamports(spent) }),
    getTransferSolInstruction({ source: payer, destination: vault, amount: lamports(saved) }),
  ]);
  return { signature: result.context.signature, vault, saved, spent };
}
```

### Validaciones antes de pedir la firma

1. Wallet conectada en Devnet (`chain: 'solana:devnet'`).
2. Monto ≥ 0.05 SOL, máximo 9 decimales, convertido con `solToLamports` (nunca con `parseFloat`).
3. Porcentaje en {5, 10, 20}.
4. Billetera disponible válida (`isAddress`), distinta de la wallet conectada y de la bóveda.
5. Saldo de la wallet ≥ monto + 5 000 lamports de comisión base.
6. Si la bóveda o la disponible tienen saldo 0, lo que reciben debe cubrir `getMinimumBalanceForRentExemption(0)` (890 880 lamports, unos 0.00089 SOL). Con el mínimo de 0.05 SOL al 5% ya se cubre (2 500 000 lamports).

### Verificación después de confirmar

`verifySplitTx(firma)` llama a `client.rpc.getTransaction(firma, { commitment: 'confirmed', encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 })` y exige `meta.err` nulo, exactamente dos instrucciones `system` de tipo `transfer`, y que destino y lamports coincidan con lo calculado. Solo entonces se despacha `DEPOSIT_CONFIRMED`; así las monedas dependen de la cadena y no de la UI.

En Solana Explorer, abran `https://explorer.solana.com/tx/<firma>?cluster=devnet` y muestren al jurado:

- **Result: Success** y el estado de confirmación.
- El firmante y pagador de la comisión = la wallet conectada.
- **Instrucción #1** System Program: Transfer a la billetera disponible, por el (100−X)%.
- **Instrucción #2** System Program: Transfer a la bóveda, por el X%.
- Los cambios de saldo de las tres cuentas.
- Extra: `https://explorer.solana.com/address/<bóveda>?cluster=devnet` lista cada depósito histórico del chanchito.

Si Explorer dice "not found", revisen que el selector de red diga Devnet y esperen unos segundos.

### Errores previstos

| Síntoma | Causa | Respuesta de la app |
| --- | --- | --- |
| El usuario cierra el popup | Firma rechazada | "Cancelaste la firma; no se movió nada" |
| Error de fondos | Sin SOL de Devnet | Link a faucet.solana.com |
| `insufficient funds for rent` | Primer depósito bajo el mínimo | Pedir un monto mayor |
| Phantom no aparece | Sin extensión o navegador móvil normal | Botón "Abrir en Phantom" con el deeplink `https://phantom.app/ul/browse/<url>?ref=<origen>` |
| Falla al conectar en Devnet | Testnet Mode apagado | Indicar Settings → Developer Settings → Testnet Mode → Solana Devnet |
| Timeout o blockhash vencido | Aprobó tarde o RPC lento | Consultar la firma antes de reintentar, para no depositar dos veces |
| HTTP 429 | RPC público saturado | Cambiar `NEXT_PUBLIC_SOLANA_RPC_URL` por otro endpoint de Devnet |

Retiro (prioridad 2): "Romper chanchito" usa `getTransferSolWithSeedInstruction({ source: bóveda, baseAccount: payer, destination, amount, fromSeed: VAULT_SEED, fromOwner: SYSTEM_PROGRAM_ADDRESS })`, firmado por la misma wallet. Solo se habilita con la olla vacía, y debe dejar la bóveda en 0 o por encima del mínimo de rent.

Plan B si Kit los traba más de 45 minutos: `@solana/web3.js@1.99.0` + `@solana/wallet-adapter-react@0.15.40` + `@solana/wallet-adapter-react-ui@0.9.40` + `@solana/wallet-adapter-base@0.9.28`, todos fijados. Es la versión más alta que aceptan esos adaptadores, y la misma lógica usa `SystemProgram.transfer` y `PublicKey.createWithSeed`.

## 5. Plan de implementación de hoy

Primero se ataca el mayor riesgo: la firma verificada en Explorer tiene que existir antes de las 15:00, para validar la demo completa con los mentores antes de que el hub cierre a las 16:00. Los tres pasos se me piden en este chat uno tras otro; cada persona integra el suyo en paralelo.

```mermaid
gantt
  title Sábado 28 de noviembre (hora de Bolivia)
  dateFormat HH:mm
  axisFormat %H:%M
  section Todos
  Setup repo, Phantom Devnet, faucet, contratos :s0, 13:00, 25m
  Congelar, probar en otro navegador, video de respaldo :s9, 17:45, 60m
  section A Solana
  Paso 1 wallet + tx dividida + verificación :a1, 13:25, 80m
  Integrar monedas, deploy en Vercel :a2, after a1, 75m
  Prioridad 2 retiro o aviso de ingreso :a3, after a2, 85m
  section B Juego
  Paso 2 reglas, reducer, localStorage, Modo Demo :b1, 13:25, 110m
  README, guion y pitch :b2, after b1, 145m
  section C UI
  Arte original y pantallas con mocks :c1, 13:25, 95m
  Paso 3 integrar hooks reales y PWA :c2, after c1, 90m
  Pulido visual y ajustes :c3, after c2, 75m
  section Hitos
  Primera firma verificada :milestone, m1, 14:45, 0m
  Demo con mentores :milestone, m2, 15:30, 0m
  Funciones congeladas :milestone, m3, 17:45, 0m
```

| Módulo | Dueño | Prioridad | Listo cuando |
| --- | --- | --- | --- |
| Setup + contratos (`types.ts`, `config.ts`) | Todos | P0 | `npm run dev` corre y Phantom muestra saldo en Devnet |
| Conexión de wallet con Kit | A | P0 | Se ve la dirección conectada en Devnet |
| Transacción dividida + `verifySplitTx` | A | P0 | Una firma con 2 transferencias abierta en Explorer |
| Saldo del chanchito (`useVault`) | A | P0 | El chanchito refleja el saldo on-chain tras depositar |
| Reglas + reducer + `localStorage` | B | P0 | El guion simulado llega a 40 monedas antes del robo |
| Modo Demo (+1 día, reiniciar) | B | P0 | Cuatro toques llevan a los duendes de 0 a 4 |
| Inicio: chanchito, duendes con tap-tap, olla con canje | C | P0 | Se juega el ciclo completo sin abrir la consola |
| PWA (manifest + íconos) | C | P1 | Chrome ofrece "Instalar" en la URL de Vercel |
| Deploy en Vercel con HTTPS | A | P1 | Funciona desde otro navegador y dispositivo |
| Ajustes (% y billetera disponible) | C | P1 | Cambiar el % cambia la división siguiente |
| README de 5 bloques + declaración de IA + video | B | P1 | Enlaces y firma de ejemplo reales |
| Historial de firmas | C | P2 | Lista con links a Explorer |
| Romper chanchito (retiro con seed) | A | P2 | Retiro verificable en Explorer con la olla vacía |
| Aviso de ingreso detectado (consulta de saldo) | A | P2 | Banner "Llegó un ingreso: ¿separar 10%?" |
| Escudo anti-duendes (segundo canje) | B | P2 | Gastar monedas evita el próximo robo |

### Qué pedirme en cada paso

1. **Paso 1 — Módulo Solana de punta a punta (A).** Pedido sugerido: "Paso 1: genera `types.ts`, `config.ts`, `.env.example`, `next.config.ts`, `app/providers.tsx`, `lib/solana/*`, `useVault`, `useSplitDeposit`, `ConnectButton`, `DepositForm`, `TxResult` y `app/depositar/page.tsx` según el doc."
   - Resultado: conectar Phantom, depositar y ver la firma verificada en Explorer.
2. **Paso 2 — Motor del juego (B).** Pedido sugerido: "Paso 2: genera `lib/game/*`, `lib/storage/save.ts`, `useGame`, `DemoPanel` y `rules.test.ts`, y conecta `DEPOSIT_CONFIRMED` con `useSplitDeposit`."
   - Resultado: el ciclo duendes → robo → olla → canje funciona con el botón "+1 día".
3. **Paso 3 — UI y PWA (C).** Pedido sugerido: "Paso 3: genera `app/layout.tsx`, `app/page.tsx`, `app/manifest.ts`, `app/ajustes/page.tsx`, `components/{piggy,goblins,pot,ui}`, los SVG originales (chanchito en 5 etapas, duende, olla) y los íconos 192, 512 y maskable, con estilo limpio tipo Meru."
   - Resultado: la app instalable que se presenta.

## Guion de demo, riesgos y checklist

La demo dura unos 90 segundos: 45 para la transacción real y su evidencia en Explorer, y 30 para el ciclo del juego con "Modo Demo: +1 día".

### Antes de presentar

- Chrome con la extensión Phantom en Testnet Mode → Solana Devnet, Cuenta 1 con al menos 1 SOL de prueba.
- La dirección de la Cuenta 2 guardada en Ajustes como billetera disponible.
- "Reiniciar demo" pulsado y una pestaña de Explorer abierta en Devnet.

### En vivo

1. Contexto en una frase: ahorrar cuesta porque el ingreso se gasta antes de separar algo (10 s).
2. Depositar 0.5 SOL al 10% y aprobar en Phantom: la app muestra 0.45 a disponible, 0.05 al chanchito y +10 monedas (20 s).
3. Abrir la firma en Explorer: Success y dos transferencias del System Program (15 s).
4. "+1 día": asoma un duende; tres toques lo espantan, +30 monedas y racha 1 (10 s).
5. "+1 día" cuatro veces: los duendes avanzan y se llevan el ahorro; la Olla de Oro queda bloqueada 3 días y la racha vuelve a 0 (10 s).
6. "Canjear 40 monedas": la olla se abre y el ahorro vuelve al chanchito (5 s).
7. Cierre: cada depósito cuesta 5 000 lamports de comisión base y queda verificable; hoja de ruta con programa timelock, Supabase con RLS e insignias cNFT (20 s).

### Riesgos y mitigación

| Riesgo | Mitigación |
| --- | --- |
| El faucet permite 2 pedidos cada 8 horas | Fondear ahora con inicio de sesión de GitHub (sube el límite) y repartir SOL de prueba entre las wallets del equipo |
| RPC público saturado o Wi-Fi del hub inestable | Endpoint alternativo de Devnet en `NEXT_PUBLIC_SOLANA_RPC_URL`, hotspot del celular y video de respaldo |
| En el celular, la PWA instalada no ve a Phantom | Presentar en la laptop; en móvil, botón "Abrir en Phantom" (navegador interno). MWA para Android queda en hoja de ruta |
| El popup de Phantom no abre en la ventana de la PWA instalada en escritorio | Probarlo en la primera hora; si falla, presentar en una pestaña normal de Chrome |
| Errores de hidratación por `localStorage` | Leerlo solo en `useEffect` |
| En otro navegador el juego arranca de cero | Es lo esperado: el dinero está en la cadena y el juego es local en el MVP; decirlo en el README |
| Un plugin de Kit bloquea más de 45 min | Plan B con versiones fijadas (sección 4) |

### Checklist de entrega

- [ ] Phantom de desarrollo en Devnet con SOL del faucet, en las tres laptops (todos)
- [ ] Repo público con `.env.example` sin secretos y `.env*.local` en `.gitignore` (A)
- [ ] `types.ts` y `config.ts` en `main` antes de separarse (B)
- [ ] Primera firma de ejemplo guardada para el README (A)
- [ ] Deploy en Vercel probado desde otro navegador y dispositivo, en Devnet (todos)
- [ ] Chrome ofrece instalar la PWA (C)
- [ ] README con los 5 bloques del documento, incluida la dirección de una bóveda y una firma real (B)
- [ ] Confirmar en el dashboard la hora de cierre, la duración del video y la regla de declaración de IA (B)
- [ ] Video demo grabado y envío hecho antes del cierre oficial del domingo (B)

## Fuentes

- Documento del equipo: Documentación y Plan de Organización — Dev3pack Hackathon La Paz 2026 (PDF adjunto)
- [Next.js + Kit (Solana Docs)](https://solana.com/docs/frontend/nextjs-solana)
- [Migrar a Kit: estado de wallet-adapter y web3.js (Solana Docs)](https://solana.com/docs/frontend/web3-compat)
- [PWA con Next.js (Next.js Docs)](https://nextjs.org/docs/app/guides/progressive-web-apps)
- [Testnet Mode (Phantom Docs)](https://docs.phantom.com/developer-powertools/testnet-mode)
- [Deeplink browse (Phantom Docs)](https://docs.phantom.com/phantom-deeplinks/other-methods/browse)
- [Faucet de Solana](https://faucet.solana.com/)
- Versiones y dependencias: consultadas con `npm view` en el registro de npm el 28/11/2026; firmas del módulo Solana y del reducer comprobadas con `tsc`
