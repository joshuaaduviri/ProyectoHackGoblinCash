import { address, isAddress, lamports, type Address, type Signature } from '@solana/kit';
import { getTransferSolInstruction } from '@solana-program/system';
import {
  BASE_FEE_LAMPORTS,
  LAMPORTS_PER_SOL,
  MIN_DEPOSIT_LAMPORTS,
  RENT_EXEMPT_ZERO_FALLBACK,
  TREASURY_ADDRESS,
} from '@/lib/config';
import type { SavePercent } from '@/lib/types';
import { client } from './client';
import { SplitError } from './errors';
import { deriveVault, getLamports } from './vault';

/** "0,5" | "0.5" | ".5" → lamports, sin float. Máximo 9 decimales. */
export function solToLamports(input: string): bigint {
  const parts = input.trim().replace(',', '.').split('.');
  if (parts.length > 2) throw new SplitError('INVALID_AMOUNT', 'Monto inválido.');
  const [ent = '', dec = ''] = parts;
  if (!/^\d*$/.test(ent) || !/^\d{0,9}$/.test(dec) || (ent === '' && dec === ''))
    throw new SplitError('INVALID_AMOUNT', 'Monto inválido (usa números y hasta 9 decimales).');
  return BigInt(ent || '0') * LAMPORTS_PER_SOL + BigInt(dec.padEnd(9, '0'));
}

/** lamports → "0.45" (sin ceros sobrantes). */
export function formatSol(value: bigint): string {
  const neg = value < 0n;
  const abs = neg ? -value : value;
  const ent = abs / LAMPORTS_PER_SOL;
  const dec = (abs % LAMPORTS_PER_SOL).toString().padStart(9, '0').replace(/0+$/, '');
  return `${neg ? '-' : ''}${ent}${dec ? `.${dec}` : ''}`;
}

export function splitLamports(total: bigint, percent: SavePercent) {
  const saved = (total * BigInt(percent)) / 100n; // redondea hacia abajo
  return { saved, spent: total - saved }; // saved + spent = total exacto
}

export function buildSplitInstructions(p: { spendingAddress: Address; vault: Address; saved: bigint; spent: bigint }) {
  const payer = client.payer; // signer de la wallet conectada (el mismo que paga la comisión)
  return [
    // #1 → cuenta principal (wallet conectada) u otra billetera opcional, (100 − X)%
    getTransferSolInstruction({ source: payer, destination: p.spendingAddress, amount: lamports(p.spent) }),
    // #2 → chanchito, X%
    getTransferSolInstruction({ source: payer, destination: p.vault, amount: lamports(p.saved) }),
  ];
}

export interface PreparedSplit {
  payer: Address;
  vault: Address;
  spendingAddress: Address;
  total: bigint;
  saved: bigint;
  spent: bigint;
  percent: SavePercent;
}

async function rentExemptZero(): Promise<bigint> {
  try {
    return await client.rpc.getMinimumBalanceForRentExemption(0n).send();
  } catch {
    return RENT_EXEMPT_ZERO_FALLBACK;
  }
}

/** Validaciones de la sección 4 del doc, ANTES de abrir Phantom. */
export async function prepareSplitDeposit(input: {
  amountSol: string;
  percent: SavePercent;
  spendingAddress: string | null;
}): Promise<PreparedSplit> {
  // 1. Wallet conectada en Devnet y capaz de firmar tx v0
  const connected = client.wallet.getState().connected;
  if (!connected) throw new SplitError('NOT_CONNECTED', 'Conecta tu wallet Phantom en Devnet.');
  if (!connected.signer) throw new SplitError('UNSUPPORTED_WALLET', 'Esta wallet no puede firmar transacciones.');
  if (!connected.supportedTransactionVersions.has(0))
    throw new SplitError('UNSUPPORTED_WALLET', 'Tu wallet no soporta transacciones versión 0.');
  const payer = address(connected.account.address);

  // 2. Monto
  const total = solToLamports(input.amountSol);
  if (total < MIN_DEPOSIT_LAMPORTS)
    throw new SplitError('BELOW_MIN', `El monto mínimo es ${formatSol(MIN_DEPOSIT_LAMPORTS)} SOL.`);

  // 3. Porcentaje
  if (!Number.isInteger(input.percent) || input.percent < 1 || input.percent > 50)
    throw new SplitError('INVALID_PERCENT', 'El porcentaje debe ser un número entero entre 1 y 50.');
  // 4. Destino del (100 − X)%: por defecto la CUENTA PRINCIPAL (la wallet conectada).
  //    Otra billetera es solo un destino opcional.
  const vault = await deriveVault(payer);
  const raw = input.spendingAddress?.trim() ?? '';
  let spendingAddress: Address = payer;
  if (raw) {
    if (!isAddress(raw)) throw new SplitError('INVALID_SPENDING', 'La otra billetera no es una dirección válida.');
    spendingAddress = address(raw);
  }
  if (spendingAddress === vault)
    throw new SplitError('INVALID_SPENDING', 'El destino del resto no puede ser el chanchito.');
  const toSelf = spendingAddress === payer;

  const { saved, spent } = splitLamports(total, input.percent);

  // 5 y 6. Saldos y rent
  const [payerBal, vaultBal, spendBal, rent] = await Promise.all([
    getLamports(payer),
    getLamports(vault),
    toSelf ? Promise.resolve(0n) : getLamports(spendingAddress),
    rentExemptZero(),
  ]);
  // Con destino = tu wallet, el (100 − X)% sale y vuelve a la misma cuenta: solo se descuenta ahorro + comisión.
  // Igual la instrucción #1 exige tener ese monto disponible en el momento.
  const needed = (toSelf ? spent : total) + BASE_FEE_LAMPORTS;
  const outflow = toSelf ? saved : total;
  if (payerBal < needed)
    throw new SplitError(
      'INSUFFICIENT_FUNDS',
      `Saldo insuficiente: tienes ${formatSol(payerBal)} SOL y necesitas ${formatSol(needed)} SOL (incluye la comisión).`,
    );
  const remaining = payerBal - outflow - BASE_FEE_LAMPORTS;
  if (remaining > 0n && remaining < rent)
    throw new SplitError('RENT', `Tu wallet debe quedar con 0 o al menos ${formatSol(rent)} SOL. Ajusta el monto.`);
  if (vaultBal === 0n && saved < rent)
    throw new SplitError('RENT', `El primer depósito al chanchito debe ser ≥ ${formatSol(rent)} SOL. Sube el monto o el %.`);
  if (!toSelf && spendBal === 0n && spent < rent)
    throw new SplitError('RENT', `La otra billetera es nueva: debe recibir ≥ ${formatSol(rent)} SOL.`);

  return { payer, vault, spendingAddress, total, saved, spent, percent: input.percent };
}

/** UNA transacción con las 2 transferencias: un solo popup en Phantom; llegan las dos o ninguna. */
export async function sendPreparedSplit(p: PreparedSplit): Promise<Signature> {
  if (client.payer.address !== p.payer)
    throw new SplitError('NOT_CONNECTED', 'Cambiaste de cuenta en Phantom. Vuelve a intentarlo.');
  const result = await client.sendTransaction(buildSplitInstructions(p));
  return result.context.signature;
}
/** Penalización por rescatar la Olla de Oro: una transferencia de tu wallet a la tesorería. */
export async function payUnlockFee(feeLamports: bigint): Promise<Signature> {
  if (!TREASURY_ADDRESS || !isAddress(TREASURY_ADDRESS))
    throw new SplitError('INVALID_SPENDING', 'Falta configurar NEXT_PUBLIC_TREASURY_ADDRESS en .env.local.');
  const connected = client.wallet.getState().connected;
  if (!connected?.signer) throw new SplitError('NOT_CONNECTED', 'Conecta tu wallet Phantom en Devnet.');
  const payerBal = await getLamports(address(connected.account.address));
  if (payerBal < feeLamports + BASE_FEE_LAMPORTS)
    throw new SplitError(
      'INSUFFICIENT_FUNDS',
      `Necesitas ${formatSol(feeLamports + BASE_FEE_LAMPORTS)} SOL para pagar la penalización.`,
    );
  const result = await client.sendTransaction([
    getTransferSolInstruction({ source: client.payer, destination: address(TREASURY_ADDRESS), amount: lamports(feeLamports) }),
  ]);
  return result.context.signature;
}