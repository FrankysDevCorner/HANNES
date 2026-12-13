import { readSetting } from "../../../shared/storage-migration.js";
import { CACHE_BUDGET_KEY, readCacheBudget, normalizeCacheBudget } from "../cache-budget.js";
// Session-local telemetry only; never dispatches evaluation jobs.
let latest = null, viewer = null, history = [], popup = null;
export function recordEvaluation(snapshot) {
  latest = snapshot;
  if (snapshot.insights) history = [...history, {time:Date.now(), ms:snapshot.insights.elapsedMs, jobs:snapshot.insights.dispatched}].slice(-120);
}
export function recordViewer(snapshot) { viewer = snapshot; }
export function monitorOpen() { return !!popup && !popup.closed; }
export function initializeTaskMonitor() {
  const button = document.getElementById('task-monitor-open');
  if (!button) return;
  const budget = document.getElementById("evaluation-cache-budget");
  if (budget) {
    budget.value = String(readCacheBudget());
    budget.addEventListener("change", () => { try { localStorage.setItem(CACHE_BUDGET_KEY, String(normalizeCacheBudget(budget.value))); } catch {} });
  }
  const toggle = document.getElementById('task-monitor-enabled');
  const status = document.getElementById('task-monitor-status');
  const key = 'hannes-performance-button-v1';
  let enabled = true;
  try { enabled = readSetting(localStorage, key) !== 'false'; } catch {}
  const apply = () => {
    button.hidden = !enabled;
    if (toggle) toggle.checked = enabled;
    if (!enabled && status) status.hidden = true;
  };
  apply();
  toggle?.addEventListener('change', () => {
    enabled = toggle.checked;
    apply();
    try { localStorage.setItem(key, String(enabled)); } catch {}
  });
  button.addEventListener('click', () => {
    if (monitorOpen()) { popup.focus(); return; }
    popup = window.open(new URL('./tools/task-monitor/index.html', document.baseURI), '_blank', 'popup,width=1000,height=740');
    if (status) { status.textContent = popup ? '' : 'Popup blocked. Allow popups and try again.'; status.hidden = !!popup; }
  });
  window.addEventListener('message', event => {
    if (!monitorOpen() || event.source !== popup || event.origin !== location.origin || event.data !== 'hannes-monitor-request') return;
    popup.postMessage({type:'hannes-monitor-data', latest, viewer, history}, location.origin);
  });
}
