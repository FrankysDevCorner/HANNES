import { definition } from "./definition.js";

const SQRT3 = Math.sqrt(3);
const APOTHEM = SQRT3 / 2;
const INV_UINT32 = 1 / 4294967296;

// Hash integer axial coordinates, not pixel coordinates: a cell keeps its
// elevation when the raster resolution changes. Signed indices are intentional.
function cellValue(q, r, seed) {
  let h = seed ^ Math.imul(q, 0x9e3779b1) ^ Math.imul(r, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) * INV_UINT32;
}

function validated(parameters) {
  const values = {};
  for (const p of definition.parameters) {
    const value = parameters[p.id] === undefined ? p.default : parameters[p.id];
    const valid = p.type === "enum" ? p.options.includes(value) :
      Number.isFinite(value) && value >= p.min && value <= p.max &&
      (p.type !== "integer" || Number.isInteger(value));
    if (!valid) throw new RangeError(`Invalid Hex Grid ${p.id}`);
    values[p.id] = value;
  }
  return values;
}

/**
 * Sample a hexagonal lattice analytically at terrain vertices.
 * Cube-coordinate rounding finds the closest centre in O(1). The distance to
 * the nearest of its six edges gives a resolution-independent border width.
 * Pointy / flat top differ by a coordinate-axis swap and appropriate scale.
 */
export function generateHexGrid(parameters = {}) {
  const {resolution: n, seed, cells, orientation, heightVariation, borderWidth} = validated(parameters);
  const height = new Float32Array(n * n);
  const border = new Float32Array(n * n);
  const cell = new Float32Array(n * n);
  const flat = orientation === "Flat top";
  // A nominal hexagon spans 1/cells of the map width in either orientation.
  const scale = cells * (flat ? 2 : SQRT3);
  const step = scale / (n - 1);
  const half = scale / 2;
  const thickness = APOTHEM * borderWidth / 100;
  const aa = Math.min(step / 2, thickness); // one-sample AA, zero-width stays off
  for (let y = 0, i = 0; y < n; y++) {
    const v = y * step - half;
    for (let x = 0; x < n; x++, i++) {
      const u = x * step - half;
      const px = flat ? v : u, py = flat ? u : v;
      const aq = px / SQRT3 - py / 3, ar = py * 2 / 3, as = -aq - ar;
      let q = Math.round(aq), r = Math.round(ar);
      const s = Math.round(as);
      const dq = Math.abs(q - aq), dr = Math.abs(r - ar), ds = Math.abs(s - as);
      if (dq > dr && dq > ds) q = -r - s;
      else if (dr > ds) r = -q - s;
      height[i] = 0.5 + (cellValue(q, r, seed) - 0.5) * heightVariation;
      if (thickness > 0) {
        const lx = px - SQRT3 * (q + r / 2), ly = py - 1.5 * r;
        const ax = Math.abs(lx), ay = Math.abs(ly);
        const distance = Math.max(0, APOTHEM - Math.max(ax, ax * 0.5 + ay * APOTHEM));
        border[i] = Math.max(0, Math.min(1, (thickness + aa - distance) / (2 * aa)));
      }
      cell[i] = 1 - border[i];
    }
  }
  const field = (data, operation) => ({width:n, height:n, data, metadata:{operation, seed}});
  return {heightmap:field(height,"hex-grid"), border:field(border,"hex-grid-border"), cell:field(cell,"hex-grid-cell")};
}
