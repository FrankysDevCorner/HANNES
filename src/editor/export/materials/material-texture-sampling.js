/** Full-resolution, repeat-wrapped bilinear sampling for material export only. */
import { materialUv, sampleVariedPixels, textureVariation } from "../../../engine/nodes/shared/algorithms/materials/material-uv.js";

export function sampleExportTexture(texture, stop, u, v) {
  if (!texture) return null;
  const { width, height, pixels } = texture;
  if (textureVariation(stop)) return sampleVariedPixels(stop,u,v,pixels,width,height).slice(0,3).map(v=>v/255);
  const [x, y] = materialUv(stop, u, v);
  // Pixel centers are at (i + 0.5) / dimension. Wrap both neighbours at tile seams.
  const fx = x * width - 0.5;
  const fy = y * height - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const tx = fx - x0, ty = fy - y0;
  const wrap = (n, size) => ((n % size) + size) % size;
  const pixel = (ix, iy, channel) => pixels[(wrap(iy, height) * width + wrap(ix, width)) * 4 + channel] / 255;
  return [0, 1, 2].map(channel => {
    const a = pixel(x0, y0, channel) * (1 - tx) + pixel(x0 + 1, y0, channel) * tx;
    const b = pixel(x0, y0 + 1, channel) * (1 - tx) + pixel(x0 + 1, y0 + 1, channel) * tx;
    return a * (1 - ty) + b * ty;
  });
}
