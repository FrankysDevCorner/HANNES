/** Curve presets and five-anchor sampling shared by editor and tests. */
export const CURVE_KEYS = ["anchorLow", "quarter", "mid", "threeQuarter", "anchorHigh"];
export const CURVE_PRESETS = Object.freeze({
  Linear: [0, 0.25, 0.5, 0.75, 1],
  Smooth: [0, 0.15625, 0.5, 0.84375, 1],
  Cliff: [0, 0.015625, 0.125, 0.421875, 1],
  Terrace: [0, 0.2, 0.4, 0.6, 1],
  Ridge: [0, 0.5, 1, 0.5, 0],
});
export function curveValues(parameters = {}) {
  return CURVE_KEYS.map((key, i) => parameters[key] ?? CURVE_PRESETS.Linear[i]);
}
export function sampleCurve(values, t, smooth = true) {
  const q = Math.max(0, Math.min(1, t)) * 4;
  const i = Math.min(3, Math.floor(q));
  let u = q - i;
  if (smooth) u = u * u * (3 - 2 * u);
  return values[i] + (values[i + 1] - values[i]) * u;
}
