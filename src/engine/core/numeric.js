// @ts-check
/** Clamp a finite number to [0, 1]; non-finite or non-number inputs become zero. */
export const clampFinite01 = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));
