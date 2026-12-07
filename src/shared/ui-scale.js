/** CSS zoom is independent of graph zoom and browser zoom. Client coordinates
 * are visual viewport CSS pixels; layout coordinates are unscaled CSS pixels. */
export const UI_SCALE_KEY = 'terraforge-ui-scale-v1';
const valid = value => ['0.8', '0.9', '1'].includes(String(value)) ? String(value) : '0.8';
export function readUiScale() {
  try { return valid(localStorage.getItem(UI_SCALE_KEY)); } catch { return '0.8'; }
}
export function uiScale() {
  return Number(document.documentElement.style.getPropertyValue('--tf-ui-scale') || '0.8');
}
export function applyUiScale(value, persist = true) {
  value = valid(value);
  document.documentElement.style.setProperty('--tf-ui-scale', value);
  if (persist) { try { localStorage.setItem(UI_SCALE_KEY, value); } catch {} }
  document.dispatchEvent(new Event('terraforge:ui-scale-changed'));
}
export function clientToLayout(value) { return value / uiScale(); }
export function localPoint(element, x, y) {
  const rect = element.getBoundingClientRect();
  return { x: clientToLayout(x - rect.left) - element.clientLeft,
    y: clientToLayout(y - rect.top) - element.clientTop };
}
