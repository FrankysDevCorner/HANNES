/** Deterministic, grid-based erosion. All calculations operate on copies of scalar fields. */
function source(field) {
  if (
    !field ||
    !Number.isInteger(field.width) ||
    !Number.isInteger(field.height) ||
    field.width < 2 ||
    field.height < 2 ||
    !(field.data instanceof Float32Array) ||
    field.data.length !== field.width * field.height
  )
    throw new TypeError("erosion requires a valid scalar field");
  for (const v of field.data)
    if (!Number.isFinite(v)) throw new TypeError("erosion requires finite samples");
}
function options(iterations, strength) {
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > 200)
    throw new RangeError("iterations must be 1–200");
  if (!Number.isFinite(strength) || strength < 0 || strength > 1)
    throw new RangeError("strength must be 0–1");
}
const dirs = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
function neighbors(i, w, h) {
  const x = i % w,
    y = Math.floor(i / w),
    result = [];
  for (const [dx, dy] of dirs) {
    const xx = x + dx,
      yy = y + dy;
    if (xx >= 0 && yy >= 0 && xx < w && yy < h) result.push(yy * w + xx);
  }
  return result;
}
function finish(field, data, metadata) {
  return {
    width: field.width,
    height: field.height,
    data,
    metadata: { ...field.metadata, ...metadata },
  };
}
/** Move high points downhill toward their four direct neighbors; mass conserving. */
export function thermalErosion(field, { iterations = 15, strength = 0.65, talus = 0.005 } = {}) {
  source(field);
  options(iterations, strength);
  if (!Number.isFinite(talus) || talus < 0 || talus > 1) throw new RangeError("talus must be 0–1");
  const { width: w, height: h } = field;
  const data = new Float32Array(field.data);
  for (let step = 0; step < iterations; step++) {
    const delta = new Float64Array(data.length);
    for (let i = 0; i < data.length; i++) {
      const down = neighbors(i, w, h)
        .map((j) => [j, data[i] - data[j] - talus])
        .filter(([, d]) => d > 0);
      if (!down.length) continue;
      const total = down.reduce((a, [, d]) => a + d, 0);
      const available = Math.min(
        Math.max(0, data[i]),
        strength * Math.max(...down.map(([, d]) => d)) * 0.6,
      );
      for (const [j, d] of down) {
        const moved = (available * d) / total;
        delta[i] -= moved;
        delta[j] += moved;
      }
    }
    for (let i = 0; i < data.length; i++) data[i] += delta[i];
  }
  return finish(field, data, { operation: "thermal-erosion", iterations, strength, talus });
}
/** Stylized hydraulic erosion: rain feeds downhill transport of sediment.
 * Erosion responds to terrain slope, not only tiny differences in water depth.
 * Material is conserved by depositing the sediment at downstream cells. */
export function hydraulicErosion(field, parameters = {}) {
  return hydraulicCore(field, parameters, false);
}
/** One simulation, with optional diagnostic outputs for material and water movement.
 * Flow vectors represent cumulative directional water transfer (grid-cell units).
 * Sediment is suspended load just before the final settling step. */
export function hydraulicErosionSimulation(field, parameters = {}) {
  return hydraulicCore(field, parameters, true);
}
/** Capture a bounded set of hydraulic terrain states without changing the existing
 * node outputs. The returned snapshots are independent copies and can be scrubbed
 * without rerunning the simulation. No snapshots are retained by normal calls.
 */
export function hydraulicErosionTimeline(field, parameters = {}, { maxSnapshots = 12 } = {}) {
  if (!Number.isInteger(maxSnapshots) || maxSnapshots < 2 || maxSnapshots > 64)
    throw new RangeError("maxSnapshots must be an integer between 2 and 64");
  const snapshots = [];
  const result = hydraulicCore(field, parameters, true, {
    maxSnapshots,
    snapshots,
  });
  return { result, snapshots };
}
function hydraulicCore(
  field,
  { iterations = 25, strength = 0.65, rainfall = 0.08, evaporation = 0.2 } = {},
  diagnostics = false,
  timeline = null,
) {
  source(field);
  options(iterations, strength);
  for (const [name, v] of Object.entries({ rainfall, evaporation }))
    if (!Number.isFinite(v) || v < 0 || v > 1) throw new RangeError(`${name} must be 0–1`);
  const { width: w, height: h } = field,
    n = w * h;
  const data = new Float32Array(field.data),
    water = new Float64Array(n),
    sediment = new Float64Array(n);
  const eroded = diagnostics ? new Float64Array(n) : null;
  const depositedTotal = diagnostics ? new Float64Array(n) : null;
  const flowX = diagnostics ? new Float64Array(n) : null;
  const flowY = diagnostics ? new Float64Array(n) : null;
  if (timeline) timeline.snapshots.push({ iteration: 0, heightmap: finish(field, new Float32Array(data), { iteration: 0 }) });
  const snapshotSteps = timeline ? new Set(Array.from({ length: Math.min(iterations, timeline.maxSnapshots - 1) }, (_, i) =>
    Math.max(1, Math.round((i + 1) * iterations / Math.min(iterations, timeline.maxSnapshots - 1))))) : null;
  for (let step = 0; step < iterations; step++) {
    const dw = new Float64Array(n),
      ds = new Float64Array(n),
      terrainDelta = new Float64Array(n);
    for (let i = 0; i < n; i++) water[i] += rainfall;
    for (let i = 0; i < n; i++) {
      let destination = -1,
        drop = 0;
      for (const j of neighbors(i, w, h)) {
        const slope = data[i] - data[j];
        if (slope > drop) {
          drop = slope;
          destination = j;
        }
      }
      if (destination < 0) continue;
      const flow = Math.min(water[i], Math.max(rainfall * 0.5, drop)) * 0.65;
      if (flow <= 0) continue;
      // Strength and rainfall scale the visible carving; keep terrain nonnegative.
      const erosion = Math.min(
        Math.max(0, data[i]),
        drop * strength * Math.min(1, flow * 8) * 0.28,
      );
      terrainDelta[i] -= erosion;
      if (diagnostics) {
        eroded[i] += erosion;
        const dx = (destination % w) - (i % w),
          dy = Math.floor(destination / w) - Math.floor(i / w);
        flowX[i] += dx * flow;
        flowY[i] += dy * flow;
      }
      const transported = sediment[i] * Math.min(1, flow / (water[i] + 1e-12));
      ds[i] -= transported;
      ds[destination] += transported + erosion;
      dw[i] -= flow;
      dw[destination] += flow;
    }
    for (let i = 0; i < n; i++) {
      data[i] += terrainDelta[i];
      water[i] = Math.max(0, (water[i] + dw[i]) * (1 - evaporation));
      sediment[i] = Math.max(0, sediment[i] + ds[i]);
      const deposited = sediment[i] * Math.max(0.01, evaporation * 0.4);
      data[i] += deposited;
      if (diagnostics) depositedTotal[i] += deposited;
      sediment[i] -= deposited;
    }
    if (snapshotSteps?.has(step + 1)) {
      // At intermediate steps, sediment is still suspended; snapshot the
      // terrain as it exists at this iteration, before final settling.
      timeline.snapshots.push({ iteration: step + 1, heightmap: finish(field, new Float32Array(data), { iteration: step + 1 }) });
    }
  }
  const suspended = new Float32Array(n);
  if (diagnostics)
    for (let i = 0; i < n; i++) {
      suspended[i] = sediment[i];
      depositedTotal[i] += sediment[i];
    }
  for (let i = 0; i < n; i++) data[i] += sediment[i];
  // The final frame must match the public terrain output exactly.
  if (timeline) {
    const final = timeline.snapshots[timeline.snapshots.length - 1];
    if (final?.iteration === iterations) final.heightmap.data.set(data);
  }
  const terrain = finish(field, data, {
    operation: "hydraulic-erosion",
    iterations,
    strength,
    rainfall,
    evaporation,
  });
  if (!diagnostics) return terrain;
  const scalar = (values, kind) =>
    finish(field, Float32Array.from(values), {
      operation: "hydraulic-erosion",
      kind,
      iterations,
      strength,
      rainfall,
      evaporation,
    });
  return {
    heightmap: terrain,
    erosion: scalar(eroded, "gross-erosion"),
    deposition: scalar(depositedTotal, "gross-deposition"),
    sediment: scalar(suspended, "suspended-sediment-before-settling"),
    flow: {
      width: w,
      height: h,
      x: Float32Array.from(flowX),
      y: Float32Array.from(flowY),
      metadata: {
        kind: "vector-field",
        operation: "hydraulic-erosion",
        quantity: "cumulative-water-transfer",
        iterations,
      },
    },
  };
}
