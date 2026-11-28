import { isSolanaError, SOLANA_ERROR__BLOCK_HEIGHT_EXCEEDED } from '@solana/kit';

export type SplitErrorCode =
  | 'NOT_CONNECTED'
  | 'UNSUPPORTED_WALLET'
  | 'INVALID_AMOUNT'
  | 'BELOW_MIN'
  | 'INVALID_PERCENT'
  | 'INVALID_SPENDING'
  | 'INSUFFICIENT_FUNDS'
  | 'RENT'
  | 'REJECTED'
  | 'EXPIRED' // blockhash vencido o timeout: no sabemos si llegó
  | 'RATE_LIMITED'
  | 'VERIFY_FAILED'
  | 'UNKNOWN';

export class SplitError extends Error {
  constructor(
    public readonly code: SplitErrorCode,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'SplitError';
  }
}

/** Errores después de los cuales la tx PUDO haber llegado: hay que buscarla antes de reintentar. */
export const isUncertain = (e: SplitError) => e.code === 'EXPIRED' || e.code === 'UNKNOWN';

/** Recorre error.cause (Kit envuelve los errores del executor). */
function causeChain(e: unknown): unknown[] {
  const out: unknown[] = [];
  let cur: unknown = e;
  for (let i = 0; cur && i < 8; i++) {
    out.push(cur);
    cur = (cur as { cause?: unknown }).cause;
  }
  return out;
}

function describe(x: unknown): string {
  const o = x as { message?: string; name?: string; context?: unknown };
  let ctx = '';
  try {
    ctx = o.context ? JSON.stringify(o.context, (_k, v) => (typeof v === 'bigint' ? v.toString() : v)) : '';
  } catch {
    ctx = '';
  }
  return `${o.name ?? ''} ${o.message ?? String(x)} ${ctx}`;
}

export function toSplitError(e: unknown): SplitError {
  if (e instanceof SplitError) return e;
  const errs = causeChain(e);
  const text = errs.map(describe).join(' | ');
  const codes = errs.map((x) => (x as { code?: unknown }).code);

  if (codes.includes(4001) || /user rejected|rejected the request|denied|declined|cancel/i.test(text))
    return new SplitError('REJECTED', 'Cancelaste la firma; no se movió nada.', { cause: e });
  if (
    errs.some((x) => isSolanaError(x, SOLANA_ERROR__BLOCK_HEIGHT_EXCEEDED)) ||
    /blockhash|block height exceeded|timed? ?out/i.test(text)
  )
    return new SplitError('EXPIRED', 'La transacción tardó demasiado. Revisamos si llegó antes de reintentar.', { cause: e });
  if (/429|too many requests/i.test(text))
    return new SplitError(
      'RATE_LIMITED',
      'El RPC de Devnet está saturado (429). Prueba otro endpoint en NEXT_PUBLIC_SOLANA_RPC_URL.',
      { cause: e },
    );
  if (/insufficient funds for rent|InsufficientFundsForRent/i.test(text))
    return new SplitError('RENT', 'El monto es muy bajo para una cuenta nueva (rent). Deposita un monto mayor.', { cause: e });
  if (/insufficient (funds|lamports)|InsufficientFunds|AccountNotFound|no record of a prior credit/i.test(text))
    return new SplitError('INSUFFICIENT_FUNDS', 'No tienes SOL de Devnet suficiente. Pide más en el faucet.', { cause: e });
  return new SplitError(
    'UNKNOWN',
    e instanceof Error ? e.message : 'Error desconocido al enviar la transacción.',
    { cause: e },
  );
}
