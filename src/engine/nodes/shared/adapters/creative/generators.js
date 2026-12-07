import { fbm } from "../../../generators/noise/implementation.js";
import { clamp, fract, hash, generator, unary } from "./heightfield.js";

const MAX_FEATURES = 20000;
export function voronoi(p) {
  const { cells = 9, seed = 42, mode = "distance", jitter = 0.9 } = p;
  return generator(
    p,
    (_x, _y, u, v) => {
      const X = u * cells,
        Y = v * cells,
        ix = Math.floor(X),
        iy = Math.floor(Y);
      let best = 1e9,
        second = 1e9,
        id = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const cx = ix + dx,
            cy = iy + dy,
            px = cx + 0.5 + (hash(cx, cy, seed) - 0.5) * jitter,
            py = cy + 0.5 + (hash(cx, cy, seed + 91) - 0.5) * jitter,
            d = Math.hypot(X - px, Y - py);
          if (d < best) {
            second = best;
            best = d;
            id = hash(cx, cy, seed + 29);
          } else if (d < second) second = d;
        }
      return mode === "cells"
        ? id
        : mode === "edges"
          ? clamp((second - best) * 3)
          : clamp(best / 1.2);
    },
    "voronoi",
  );
}
export function crater(p) {
  const { count = 24, seed = 42, radius = 0.065, variation = 0.65, rim = 0.22, depth = 0.7 } = p;
  const craters = Array.from(
    { length: Math.max(1, Math.min(MAX_FEATURES, Math.round(count))) },
    (_, i) => ({
      x: hash(i, 3, seed),
      y: hash(i, 7, seed),
      r: radius * (1 - variation * hash(i, 11, seed)),
    }),
  );
  return generator(
    p,
    (_x, _y, u, v) => {
      let h = 0.5;
      for (const c of craters) {
        const d = Math.hypot(u - c.x, v - c.y) / Math.max(0.0001, c.r);
        if (d < 1) h -= depth * (1 - d * d) * 0.5;
        h += rim * Math.exp(-Math.pow((d - 1) / 0.16, 2));
      }
      return clamp(h);
    },
    "crater-field",
  );
}
export function dunes(p) {
  const { frequency = 12, direction = 30, asymmetry = 0.5, irregularity = 0.25, seed = 42 } = p,
    rad = (direction * Math.PI) / 180,
    c = Math.cos(rad),
    s = Math.sin(rad);
  return generator(
    p,
    (_x, _y, u, v) => {
      const warp = fbm(u * 3, v * 3, seed, 3, 0.5) - 0.5;
      const phase = (u * c + v * s + warp * irregularity) * frequency;
      const t = fract(phase),
        shape = Math.pow(t, 0.5 + asymmetry * 3);
      return clamp(0.12 + 0.83 * shape);
    },
    "dunes",
  );
}
export function waves(p) {
  const { frequency = 12, spiral = 0, centerX = 0.5, centerY = 0.5, amplitude = 1 } = p;
  return generator(
    p,
    (_x, _y, u, v) => {
      const dx = u - centerX,
        dy = v - centerY,
        angle = Math.atan2(dy, dx) / (Math.PI * 2);
      return clamp(
        0.5 +
          0.5 *
            amplitude *
            Math.cos(2 * Math.PI * (Math.hypot(dx, dy) * frequency + angle * spiral)),
      );
    },
    "radial-waves",
  );
}
export function faults(p) {
  const { count = 5, seed = 42, offset = 0.13, softness = 0.018 } = p;
  const lines = Array.from(
    { length: Math.max(1, Math.min(MAX_FEATURES, Math.round(count))) },
    (_, i) => ({
      angle: hash(i, 1, seed) * Math.PI * 2,
      x: hash(i, 2, seed),
      y: hash(i, 3, seed),
      sign: hash(i, 4, seed) > 0.5 ? 1 : -1,
    }),
  );
  return generator(
    p,
    (_x, _y, u, v) =>
      clamp(
        0.5 +
          lines.reduce(
            (sum, l) =>
              sum +
              l.sign *
                offset *
                Math.tanh(
                  ((u - l.x) * Math.cos(l.angle) + (v - l.y) * Math.sin(l.angle)) /
                    Math.max(0.0001, softness),
                ),
            0,
          ),
      ),
    "fault-lines",
  );
}
export function tectonic(p) {
  const base = voronoi({ ...p, mode: "edges", cells: p.plates ?? 8, seed: p.seed ?? 42 });
  const strength = p.strength ?? 0.8;
  return unary(base, (v) => clamp(Math.pow(v, 2) * strength), "tectonic-plates");
}
export function strata(p) {
  const { layers = 14, angle = 20, warp = 0.15, seed = 42 } = p,
    rad = (angle * Math.PI) / 180;
  return generator(
    p,
    (_x, _y, u, v) => {
      const q =
        (u * Math.cos(rad) + v * Math.sin(rad) + (fbm(u * 4, v * 4, seed, 3, 0.5) - 0.5) * warp) *
        layers;
      return clamp(0.15 + 0.8 * fract(q));
    },
    "strata",
  );
}
export function shapes(p) {
  const { shape = "circle", centerX = 0.5, centerY = 0.5, size = 0.3, softness = 0.04 } = p;
  return generator(
    p,
    (_x, _y, u, v) => {
      const dx = Math.abs(u - centerX),
        dy = Math.abs(v - centerY),
        d =
          shape === "rectangle"
            ? Math.max(dx, dy)
            : shape === "diamond"
              ? dx + dy
              : Math.hypot(dx, dy);
      return clamp((size - d) / Math.max(0.00001, softness));
    },
    "shape",
  );
}
