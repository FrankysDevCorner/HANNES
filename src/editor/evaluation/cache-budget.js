import { readSetting } from "../../shared/storage-migration.js";
export const CACHE_BUDGET_KEY = 'hannes-evaluation-cache-mib-v1';
export const CACHE_BUDGET_OPTIONS = [64,128,256,512,1024,2048];
export const DEFAULT_CACHE_MIB = 256;
export function normalizeCacheBudget(value) {
  const n = Number(value);
  return CACHE_BUDGET_OPTIONS.includes(n) ? n : DEFAULT_CACHE_MIB;
}
export function readCacheBudget() {
  try { return normalizeCacheBudget(readSetting(localStorage, CACHE_BUDGET_KEY)); }
  catch { return DEFAULT_CACHE_MIB; }
}
export function cacheBudgetBytes() { return readCacheBudget() * 1048576; }
