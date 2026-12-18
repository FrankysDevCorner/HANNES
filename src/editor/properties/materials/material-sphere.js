import { texturePixelOffset, sampleVariedPixels, textureVariation, macroColorFactor } from "../../../engine/nodes/shared/algorithms/materials/material-uv.js";

/** CPU-rendered, interactive lit sphere; preview only, not a full PBR shader. */
export function spherePixels(
  layer,
  { size = 256, yaw = 0, pitch = 0, texture = null, normal = null, roughnessMap = null, metallic = null, bump = null, ao = null } = {},
) {
  const pixels = new Uint8ClampedArray(size * size * 4);
  const strength = Math.max(0, Math.min(2, Number(layer.normalStrength ?? 1)));
  const color = String(layer.color || "#888888");
  const fallback = /^#[0-9a-f]{6}$/i.test(color)
    ? [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
    : [136, 136, 136];
  const light = [-0.45, 0.62, 0.64],
    view = [0, 0, 1];
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    cy = Math.cos(yaw),
    sy = Math.sin(yaw);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 4,
        dx = (x + 0.5 - size / 2) / (size * 0.45),
        dy = (size / 2 - y - 0.5) / (size * 0.45),
        r2 = dx * dx + dy * dy;
      if (r2 >= 1) continue;
      const dz = Math.sqrt(1 - r2);
      const ry = dy * cp - dz * sp,
        rz = dy * sp + dz * cp;
      const rx = dx * cy + rz * sy,
        zz = -dx * sy + rz * cy;
      const u = 0.5 + Math.atan2(rx, zz) / (2 * Math.PI),
        v = 0.5 - Math.asin(Math.max(-1, Math.min(1, ry))) / Math.PI;
      let base = fallback;
      if (texture) {
        const i = texturePixelOffset(layer, u, v, texture.width, texture.height);
        base = textureVariation(layer) ? sampleVariedPixels(layer,u,v,texture.data,texture.width,texture.height) : [texture.data[i], texture.data[i + 1], texture.data[i + 2]];
      }
      const macro = macroColorFactor(layer,u,v);
      if(macro!==1)base=base.map((value,i)=>i<3?Math.max(0,Math.min(255,value*macro)):value);
      let nx = dx,
        ny = dy,
        nz = dz;
      const scalarAt = (map, uu = u, vv = v) => {
        if (!map) return null;
        const i = texturePixelOffset(layer, uu, vv, map.width, map.height);
        return map.data[i] / 255;
      };
      if (bump) {
        const du = 1 / Math.max(32, bump.width), dv = 1 / Math.max(32, bump.height);
        nx += (scalarAt(bump, u - du, v) - scalarAt(bump, u + du, v)) * 1.8;
        ny += (scalarAt(bump, u, v - dv) - scalarAt(bump, u, v + dv)) * 1.8;
      }
      if (normal && strength) {
        const i = texturePixelOffset(layer, u, v, normal.width, normal.height);
        const rgb = textureVariation(layer) ? sampleVariedPixels(layer,u,v,normal.data,normal.width,normal.height) : normal.data.subarray(i,i+3);
        const tx = (rgb[0] / 127.5 - 1) * strength,
          ty = (rgb[1] / 127.5 - 1) * strength,
          tz = Math.max(0.01, rgb[2] / 127.5 - 1);
        // Screen-space approximation of tangent-space perturbation for preview.
        nx += tx * 0.4;
        ny += ty * 0.4;
        nz += tz * 0.4 - 0.4;
        const length = Math.hypot(nx, ny, nz) || 1;
        nx /= length;
        ny /= length;
        nz /= length;
      }
      const diffuse = Math.max(0, nx * light[0] + ny * light[1] + nz * light[2]);
      const hx = light[0] + view[0],
        hy = light[1] + view[1],
        hz = light[2] + view[2],
        hl = Math.hypot(hx, hy, hz);
      const roughnessScale = Math.max(0.04, Math.min(1, Number(layer.roughness ?? 1)));
      const rough = Math.max(0.04, Math.min(1,
        (scalarAt(roughnessMap) ?? 1) * roughnessScale,
      ));
      const metal = Math.max(0, Math.min(1, scalarAt(metallic) ?? Number(layer.metallic ?? 0)));
      const occlusion = Math.max(0, Math.min(1, scalarAt(ao) ?? 1));
      const spec =
        Math.pow(
          Math.max(0, (nx * hx + ny * hy + nz * hz) / hl),
          Math.max(2, 100 * (1 - rough) ** 2 + 2),
        ) *
        (1 - rough) *
        0.85;
      const illumination = (0.18 + 0.82 * diffuse) * occlusion;
      for (let c = 0; c < 3; c++)
        pixels[o + c] = Math.min(255, base[c] * illumination + (255 * (1 - metal) + base[c] * metal) * spec);
      pixels[o + 3] = 255;
    }
  return pixels;
}
