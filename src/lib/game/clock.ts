/** Reloj virtual: hora real + días sumados con "Modo Demo: +1 día". */
export const nowMs = (demoOffsetMs: number, realNow: number = Date.now()) => realNow + demoOffsetMs;
