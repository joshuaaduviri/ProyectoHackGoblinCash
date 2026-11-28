import { createAddressWithSeed, type Address } from '@solana/kit';
import { SYSTEM_PROGRAM_ADDRESS } from '@solana-program/system';
import { VAULT_SEED } from '@/lib/config';
import { client } from './client';

/** Dirección del chanchito: derivada de la wallet, sin clave privada. Solo la wallet puede retirar (TransferSolWithSeed). */
export const deriveVault = (owner: Address): Promise<Address> =>
  createAddressWithSeed({ baseAddress: owner, programAddress: SYSTEM_PROGRAM_ADDRESS, seed: VAULT_SEED });

export async function getLamports(account: Address): Promise<bigint> {
  const { value } = await client.rpc.getBalance(account, { commitment: 'confirmed' }).send();
  return value;
}

export async function getVaultLamports(owner: Address): Promise<bigint> {
  return getLamports(await deriveVault(owner));
}
