'use client';

import { useSyncExternalStore } from 'react';

const noop = () => () => {};

/** false en el servidor y en la hidratación; true después. Evita mismatches con wallet/localStorage. */
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);
