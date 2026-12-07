import { sampleExportTexture } from "./material-texture-sampling.js";
import { materialExportData } from "./material-export.js";

export function rasterColorTexture(terrain, textures, width, height) {
  const metadata = terrain.metadata || {};
  if (metadata.materialLayers?.length) {
    const stops = metadata.materialLayers;
    return materialExportData(terrain, (stop, u, v) => {
      const tex = textures[stops.indexOf(stop)];
      return tex ? sampleExportTexture(tex, stop, u, v) : null;
    }, { width, height }).colors;
  }
  const image = metadata.sourceColorImage;
  if (image?.width > 0 && image?.height > 0 && image.data?.length === image.width * image.height * 4) {
    const pixels = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const sx = Math.min(image.width - 1, Math.floor((x + 0.5) * image.width / width));
      const sy = Math.min(image.height - 1, Math.floor((y + 0.5) * image.height / height));
      const src = (sy * image.width + sx) * 4, dst = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) pixels[dst + c] = image.data[src + c];
    }
    return pixels;
  }
  throw new Error("No color texture available. Connect a textured terrain or material layers to the Simple Output.");
}
// Deterministic orthographic surface shading: no camera movement or WebGL readback.
// Sample the original heightfield so export resolution does not alter the lighting.
export function bakeSurfaceLighting(terrain, pixels, width, height, strength, base) {
  const source = terrain.data, sw = terrain.width, sh = terrain.height;
  const sample = (x, y) => source[Math.max(0, Math.min(sh - 1, y)) * sw + Math.max(0, Math.min(sw - 1, x))] || 0;
  const light = [0.48, 0.72, 0.50];
  const out = new Uint8Array(pixels);
  for (let y = 0; y < height; y++) {
    const sy = Math.min(sh - 1, Math.floor((y + 0.5) * sh / height));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(sw - 1, Math.floor((x + 0.5) * sw / width));
      const dx = (sample(sx + 1, sy) - sample(sx - 1, sy)) * sw * 0.5;
      const dz = (sample(sx, sy + 1) - sample(sx, sy - 1)) * sh * 0.5;
      const length = Math.hypot(dx, 2, dz);
      const diffuse = Math.max(0, (-dx * light[0] + 2 * light[1] - dz * light[2]) / length);
      const brightness = base + strength * diffuse;
      const i = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) out[i + c] = Math.min(255, Math.round(pixels[i + c] * brightness));
    }
  }
  return out;
}
