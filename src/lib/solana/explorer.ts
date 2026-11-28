import { CLUSTER, EXPLORER_BASE } from '@/lib/config';

export const explorerTxUrl = (signature: string) =>
  `${EXPLORER_BASE}/tx/${signature}?cluster=${CLUSTER}`;

export const explorerAddressUrl = (address: string) =>
  `${EXPLORER_BASE}/address/${address}?cluster=${CLUSTER}`;

export const shortAddress = (value: string, chars = 4) =>
  value.length <= chars * 2 + 1 ? value : `${value.slice(0, chars)}…${value.slice(-chars)}`;
