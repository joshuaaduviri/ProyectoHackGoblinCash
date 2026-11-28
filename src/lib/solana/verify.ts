import { signature as toSignature, type Signature } from '@solana/kit';
import { client } from './client';
import type { PreparedSplit } from './split';

const COMPUTE_BUDGET = 'ComputeBudget111111111111111111111111111111';

export type VerifyResult = { ok: true } | { ok: false; reason: string };

type ParsedTransfer = { program: string; parsed: { type: string; info: { source: string; destination: string; lamports: number | bigint } } };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Lee la tx de Devnet y exige: meta.err nulo, exactamente 2 System Transfer
 * (1º a la disponible por `spent`, 2º a la bóveda por `saved`), ambas desde la wallet.
 * Solo se toleran además instrucciones de Compute Budget (Phantom puede agregar prioridad).
 */
export async function verifySplitTx(sig: Signature | string, expected: PreparedSplit, retries = 6): Promise<VerifyResult> {
  let tx = null;
  for (let i = 0; i < retries && !tx; i++) {
    tx = await client.rpc
      .getTransaction(toSignature(sig), { commitment: 'confirmed', encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 })
      .send();
    if (!tx) await sleep(1500);
  }
  if (!tx) return { ok: false, reason: 'La transacción aún no aparece en Devnet.' };
  if (tx.meta?.err) return { ok: false, reason: `La transacción falló on-chain: ${JSON.stringify(tx.meta.err)}` };

  const ixs = tx.transaction.message.instructions as unknown as Array<Record<string, unknown>>;
  const transfers: ParsedTransfer[] = [];
  for (const ix of ixs) {
    const programId = String(ix.programId ?? '');
    if (programId === COMPUTE_BUDGET) continue;
    const p = ix as unknown as ParsedTransfer;
    if (p.program === 'system' && p.parsed?.type === 'transfer') transfers.push(p);
    else return { ok: false, reason: `Instrucción inesperada del programa ${programId}.` };
  }
  if (transfers.length !== 2) return { ok: false, reason: `Se esperaban 2 transferencias y hay ${transfers.length}.` };

  const want = [
    { to: expected.spendingAddress, amount: expected.spent, label: 'cuenta principal' },
    { to: expected.vault, amount: expected.saved, label: 'chanchito' },
  ];
  for (let i = 0; i < 2; i++) {
    const { info } = transfers[i].parsed;
    if (info.source !== expected.payer) return { ok: false, reason: `Transferencia #${i + 1}: origen distinto a tu wallet.` };
    if (info.destination !== want[i].to) return { ok: false, reason: `Transferencia #${i + 1}: destino no es la ${want[i].label}.` };
    if (BigInt(info.lamports) !== want[i].amount) return { ok: false, reason: `Transferencia #${i + 1}: monto distinto al calculado.` };
  }
  return { ok: true };
}

/**
 * Tras un timeout / blockhash vencido: busca en el historial de la bóveda una tx reciente
 * que coincida exactamente con lo preparado, para NO depositar dos veces.
 */
export async function findRecentSplitTx(expected: PreparedSplit, sinceUnixSec: number): Promise<Signature | null> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const sigs = await client.rpc.getSignaturesForAddress(expected.vault, { limit: 10, commitment: 'confirmed' }).send();
    for (const s of sigs) {
      if (s.err) continue;
      if (s.blockTime != null && Number(s.blockTime) < sinceUnixSec - 30) continue;
      const v = await verifySplitTx(s.signature, expected, 1);
      if (v.ok) return s.signature;
    }
    await sleep(3000);
  }
  return null;
}
