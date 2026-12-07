/** Shared UI metadata for built-in and future custom node parameters. */
export function parameterControlSpec(parameter) {
  const p = parameter;
  // Square output resolutions use a consistent UI grid. Do not alter
  // legacy project values or unrelated export / width controls.
  if (['resolution','tileResolution'].includes(p.id) && p.type === 'integer' && p.label !== 'Width') {
    return { ...p, min: 32, max: 4096, step: 32, slider: true,
      sliderMin: 32, sliderMax: 4096, sliderStep: 32 };
  }
  if (!["number", "integer"].includes(p.type)) return { ...p, step: null, slider: false };
  const min = Number.isFinite(p.min) ? p.min : undefined;
  const max = Number.isFinite(p.max) ? p.max : undefined;
  const range = min !== undefined && max !== undefined ? max - min : undefined;
  const step =
    p.step ??
    (p.type === "integer"
      ? 1
      : range === undefined
        ? "any"
        : range <= 0.02
          ? 0.0001
          : range <= 0.2
            ? 0.001
            : range <= 2
              ? 0.01
              : range <= 20
                ? 0.1
                : range <= 200
                  ? 1
                  : 10);
  // A recommended slider viewport need not constrain the numeric input.
  const sliderMin = Number.isFinite(p.sliderMin) ? p.sliderMin : min;
  const sliderMax = Number.isFinite(p.sliderMax) ? p.sliderMax : max;
  const sliderRange =
    sliderMin !== undefined && sliderMax !== undefined ? sliderMax - sliderMin : undefined;
  const sliderStep =
    p.sliderStep ??
    p.step ??
    (p.type === "integer"
      ? 1
      : sliderRange === undefined
        ? 0.01
        : sliderRange <= 2
          ? 0.01
          : sliderRange <= 20
            ? 0.1
            : 1);
  const slider =
    p.slider !== false &&
    sliderRange !== undefined &&
    sliderRange > 0 &&
    Number.isFinite(sliderStep) &&
    sliderStep > 0 &&
    sliderRange / sliderStep <= 10000 &&
    (p.type !== "integer" || sliderRange <= 1024);
  return { ...p, min, max, step, slider, sliderMin, sliderMax, sliderStep };
}

export function normalizeParameterValue(parameter, value) {
  const p = parameterControlSpec(parameter);
  if (p.type !== "number" && p.type !== "integer") return value;
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error("Expected a finite number.");
  if (p.type === "integer" && !Number.isInteger(n)) throw new Error("Expected an integer.");
  if (p.min !== undefined && n < p.min) throw new Error(`Minimum: ${p.min}`);
  if (p.max !== undefined && n > p.max) throw new Error(`Maximum: ${p.max}`);
  if (['resolution','tileResolution'].includes(p.id) && p.type === 'integer' && p.label !== 'Width' &&
      n % 32 !== 0) throw new Error('Resolution must be a multiple of 32.');
  // Other parameter steps control slider precision only.
  return n;
}
