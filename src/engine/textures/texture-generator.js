// Seeded, periodic surface fields. All lattice frequencies are integers so that
// the same continuous surface repeats at u/v + 1, without duplicating pixels.
export const texturePresets = Object.freeze({
  sand: Object.freeze({ label: 'Sand', color: '#c6a579', detailLabel: 'Ripples', detail: 0.35 }),
  rock: Object.freeze({ label: 'Rock', color: '#797873', detailLabel: 'Fractures', detail: 0.55 }),
  grass: Object.freeze({ label: 'Grass', color: '#63783c', detailLabel: 'Coverage', detail: 0.85 }),
  snow: Object.freeze({ label: 'Snow', color: '#e5ebef', detailLabel: 'Powder', detail: 0.75 })
});
export const textureResolutions = [256, 512, 1024, 2048];
export const generatedChannels = ['albedo', 'normal', 'height', 'roughness', 'metallic', 'ao'];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const wrap = (x, n) => ((x % n) + n) % n;
const smooth = t => t * t * (3 - 2 * t);
const ramp = (a, b, x) => smooth(clamp((x - a) / (b - a)));
function hash(x, y, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(u, v, nx, ny, seed) {
  const x = u * nx, y = v * ny, ix = Math.floor(x), iy = Math.floor(y);
  const a = wrap(ix, nx), b = wrap(ix + 1, nx), c = wrap(iy, ny), d = wrap(iy + 1, ny);
  const tx = smooth(x - ix), ty = smooth(y - iy);
  return mix(mix(hash(a, c, seed), hash(b, c, seed), tx), mix(hash(a, d, seed), hash(b, d, seed), tx), ty);
}
function stones(u, v, cells, seed) {
  const x = u * cells, y = v * cells, ix = Math.floor(x), iy = Math.floor(y);
  let nearest = Infinity, second = Infinity, tone = 0.5;
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
    const cx = ix + i, cy = iy + j, a = wrap(cx, cells), b = wrap(cy, cells);
    const dx = cx + 0.12 + 0.76 * hash(a, b, seed) - x;
    const dy = cy + 0.12 + 0.76 * hash(a, b, seed + 17) - y;
    const distance = dx * dx + dy * dy;
    if (distance < nearest) {
      second = nearest; nearest = distance; tone = hash(a, b, seed + 43);
    } else if (distance < second) second = distance;
  }
  return { edge: Math.sqrt(second) - Math.sqrt(nearest), distance: Math.sqrt(nearest), tone };
}
const bladeDirections = Array.from({length:32},(_,i)=>[Math.cos(i*Math.PI/16),Math.sin(i*Math.PI/16)]);
function grassBlades(u, v, cells, seed) {
  const x = u * cells, y = v * cells, ix = Math.floor(x), iy = Math.floor(y);
  let blades = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ix + i, cy = iy + j, a = wrap(cx, cells), b = wrap(cy, cells);
    const dx = x - cx - hash(a,b,seed), dy = y - cy - hash(a,b,seed+21);
    const h = hash(a,b,seed+39), [cos,sin] = bladeDirections[Math.floor(h*32)];
    const along = dx*cos + dy*sin, across = -dx*sin + dy*cos;
    const length = 0.44 + 0.26 * h;
    if (Math.abs(along) >= length) continue;
    const t = (along / length + 1) * 0.5;
    const width = (0.13 + 0.08*h) * (1-0.8*t);
    const bend = 0.15 * (t*t - 0.25);
    const blade = (1-ramp(width*0.25,width,Math.abs(across-bend)))
      * ramp(0,0.12,t) * (1-ramp(0.84,1,t)) * (0.55+0.45*h);
    blades = Math.max(blades,blade);
  }
  return blades;
}
export function normalizeTextureSettings(values = {}) {
  const type = values.type ?? 'sand';
  if (!Object.hasOwn(texturePresets, type)) throw Error('Unknown material type.');
  const preset = texturePresets[type];
  const seed = Number(values.seed ?? 42), resolution = Number(values.resolution ?? 1024);
  const scale = Number(values.scale ?? 1), variation = Number(values.variation ?? 0.45);
  const detail = Number(values.detail ?? preset.detail), color = values.color ?? preset.color;
  const metallic = Number(values.metallic ?? 0), aoStrength = Number(values.aoStrength ?? 0.65);
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error('Seed must be an integer from 0 to 4294967295.');
  if (!textureResolutions.includes(resolution)) throw Error('Unsupported texture resolution.');
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw Error('Invalid base color.');
  if (![scale, variation, detail, metallic, aoStrength].every(Number.isFinite) || scale < 0.5 || scale > 2 || variation < 0 || variation > 1 || detail < 0 || detail > 1 || metallic < 0 || metallic > 1 || aoStrength < 0 || aoStrength > 1) throw Error('Texture controls are out of range.');
  return { type, seed, resolution, scale, variation, detail, color, metallic, aoStrength };
}
export function sampleSurface(s, u, v) {
  const f = n => Math.max(1, Math.round(n * s.scale));
  const n = (a, b, offset) => noise(u, v, f(a), f(b), s.seed + offset);
  const broad = n(4, 4, 11) - 0.5, medium = n(13, 13, 23) - 0.5;
  const fine = n(64, 64, 37) - 0.5, grain = n(170, 170, 53) - 0.5;
  let height, shade, roughness, tint = 0;
  if (s.type === 'sand') {
    const ripple = Math.sin(2 * Math.PI * (u * f(5) + v * f(13) + 1.5 * n(4, 5, 59)));
    const ridges = Math.pow(0.5 + 0.5 * ripple, 2) - 0.375;
    height = 0.5 + 0.12 * broad + 0.09 * medium + 0.15 * fine + 0.10 * grain + 0.27 * s.detail * ridges;
    shade = 0.50 * broad + 0.36 * medium + 0.33 * fine + 0.35 * grain + 0.13 * s.detail * ridges;
    roughness = 0.84 + 0.12 * fine + 0.08 * grain;
    tint = 0.07 * medium;
  } else if (s.type === 'rock') {
    const wu = u + 0.055 * n(7, 7, 71), wv = v + 0.055 * n(7, 7, 79);
    const site = stones(wu, wv, f(8), s.seed + 83);
    const crack = 1 - ramp(0.008, 0.13, site.edge);
    const face = (site.tone - 0.5) * ramp(0, 0.16, site.edge);
    height = 0.53 + 0.22 * broad + 0.18 * medium + 0.22 * fine + 0.12 * grain + 0.14 * face - 0.34 * s.detail * crack;
    shade = 0.40 * broad + 0.35 * medium + 0.42 * fine + 0.20 * grain + 0.28 * face - 0.38 * s.detail * crack;
    roughness = 0.78 + 0.18 * medium + 0.16 * fine + 0.08 * crack;
    tint = 0.11 * face;
  } else if (s.type === 'grass') {
    const coverage = ramp(0.15, 0.42, 0.5 + broad + 0.23 * medium + (s.detail - 0.5) * 0.85);
    const blades = grassBlades(u, v, f(105), s.seed + 101);
    const tuft = n(45, 45, 109) - 0.5;
    height = 0.36 + 0.13 * medium + 0.10 * fine + coverage * (0.12 + 0.28 * blades + 0.10 * tuft);
    shade = 0.47 * broad + 0.34 * medium + 0.17 * fine + 0.49 * (blades - 0.2) + 0.24 * tuft - 0.12 * (1 - coverage);
    roughness = 0.87 + 0.08 * fine - 0.12 * coverage * blades;
    tint = -0.5 * (1 - coverage) + 0.11 * medium;
  } else {
    const drifts = n(8, 11, 127) - 0.5;
    height = 0.5 + 0.24 * broad + 0.16 * drifts + 0.09 * medium + (0.03 + 0.14 * s.detail) * fine + 0.10 * s.detail * grain;
    shade = 0.095 * broad + 0.08 * drifts + 0.06 * medium + 0.07 * s.detail * fine + 0.04 * s.detail * grain;
    roughness = 0.46 + 0.40 * s.detail + 0.12 * medium + 0.08 * fine;
    tint = 0.03 * drifts;
  }
  return { height: clamp(height), shade, roughness: clamp(roughness), tint };
}

export function generateTexture(values) {
  const s = normalizeTextureSettings(values), size = s.resolution, count = size * size;
  const heights = new Float32Array(count);
  const maps = Object.fromEntries(generatedChannels.map(key => [key, new Uint8ClampedArray(count * 4)]));
  const [r, g, b] = [1, 3, 5].map(i => parseInt(s.color.slice(i, i + 2), 16));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, j = i * 4;
    const sample = sampleSurface(s, (x + 0.5) / size, (y + 0.5) / size);
    heights[i] = sample.height;
    const factor = 1 + sample.shade * s.variation * 1.65;
    maps.albedo[j] = r * factor - sample.tint * 42;
    maps.albedo[j + 1] = g * factor + sample.tint * 39;
    maps.albedo[j + 2] = b * factor + sample.tint * 13;
    maps.albedo[j + 3] = 255;
    for (const [channel, value] of [['height', sample.height], ['roughness', sample.roughness], ['metallic', s.metallic]]) {
      const m = maps[channel]; m[j] = m[j + 1] = m[j + 2] = value * 255; m[j + 3] = 255;
    }
  }
  // Central differences use periodic neighbors, including across both tile edges.
  // Rows increase downwards; OpenGL normal-map green points towards increasing V (up).
  const strength = { sand: 0.004, rock: 0.008, grass: 0.003, snow: 0.003 }[s.type] * size / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (heights[y * size + (x + 1) % size] - heights[y * size + (x + size - 1) % size]) * strength;
    const dy = (heights[((y + 1) % size) * size + x] - heights[((y + size - 1) % size) * size + x]) * strength;
    const length = Math.hypot(dx, dy, 1), j = (y * size + x) * 4;
    maps.normal[j] = (1 - dx / length) * 127.5;
    maps.normal[j + 1] = (1 + dy / length) * 127.5;
    maps.normal[j + 2] = (1 + 1 / length) * 127.5;
    maps.normal[j + 3] = 255;
  }
  // Local horizon approximation: nearby higher features block ambient light.
  // Periodic offsets preserve seamless boundaries; normalized radii keep the
  // apparent cavity scale consistent across output resolutions.
  const radii = [1, 3, 8].map(r => Math.max(1, Math.round(r * size / 256)));
  const directions = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, j = i * 4;
    let occlusion = 0;
    for (const [dx,dy] of directions) {
      let horizon = 0;
      for (const r of radii) {
        const neighbor = heights[wrap(y + dy*r, size)*size + wrap(x + dx*r, size)];
        horizon = Math.max(horizon, (neighbor - heights[i]) * (size / 256) / r);
      }
      occlusion += clamp(horizon * 4);
    }
    const ao = 255 * (1 - s.aoStrength * occlusion / directions.length);
    maps.ao[j] = maps.ao[j+1] = maps.ao[j+2] = ao;
    maps.ao[j+3] = 255;
  }
  return { size, maps };
}
