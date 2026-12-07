import { bakePbrPair } from '../../../materials/pbr-bake.js';
/** Blend two independent material streams without touching terrain geometry. */

const clamp = (x) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));
function shapeMask(mask, parameters) {
  if (!mask) return null;
  const mode = parameters.mode ?? "Linear";
  if (!["Linear", "Smooth", "Hard"].includes(mode)) throw new RangeError("unknown material mask transition");
  const threshold = clamp(Number(parameters.threshold ?? 0.5));
  const data = Float32Array.from(mask.data, sample => {
    let t = clamp(Number(sample));
    if (parameters.invert === "Yes") t = 1 - t;
    if (mode === "Smooth") t = t * t * (3 - 2 * t);
    if (mode === "Hard") t = t >= threshold ? 1 : 0;
    return t;
  });
  return { width: mask.width, height: mask.height, data };
}
function validate(m, name) {
  if (
    m?.kind !== "material" ||
    !Number.isInteger(m.width) ||
    !Number.isInteger(m.height) ||
    m.width < 1 ||
    m.height < 1 ||
    !Array.isArray(m.metadata?.materialLayers) ||
    !m.metadata.materialLayers.length
  )
    throw new TypeError(`${name} requires valid material data`);
  const maps = m.metadata.materialWeightMaps;
  if (
    maps !== undefined &&
    (!Array.isArray(maps) ||
      maps.length !== m.metadata.materialLayers.length ||
      maps.some((a) => !a || a.length !== m.width * m.height))
  )
    throw new RangeError(`${name} material weight maps must match layer count and resolution`);
}
export function mergeMaterialData(a, b, mask = null, parameters = {}) {
  validate(a, "Material A");
  validate(b, "Material B");
  if (a.width !== b.width || a.height !== b.height)
    throw new RangeError("material merge resolution must match");
  const size = a.width * a.height;
  if (mask && (mask.width !== a.width || mask.height !== a.height || mask.data?.length !== size))
    throw new RangeError("material merge mask resolution must match");
  const blend = clamp(Number(parameters.blend ?? 0.5));
  const layers = [
    ...structuredClone(a.metadata.materialLayers),
    ...structuredClone(b.metadata.materialLayers),
  ];
  const maps = layers.map(() => new Uint8Array(size));
  // Height-only layers have no stored masks: require a heightmap input to
  // reconstruct their weights. Never fabricate weights from layer stops.
  if (!a.metadata.materialWeightMaps || !b.metadata.materialWeightMaps)
    throw new Error(
      "material merge requires distribution weight maps on both inputs (use Procedural Material Distribution)",
    );
  for (let i = 0; i < size; i++) {
    const t = mask ? clamp(blend * clamp(Number(mask.data[i]))) : blend;
    let k = 0;
    for (const [src, factor] of [[a, 1 - t], [b, t]]) {
      for (const sourceMap of src.metadata.materialWeightMaps)
        maps[k++][i] = Math.round(sourceMap[i] * factor);
    }
  }
  return {
    kind: "material",
    width: a.width,
    height: a.height,
    metadata: { materialLayers: layers, materialWeightMaps: maps },
  };
}

import { requireInput } from "../../shared/adapters/require-input.js";
export const execute = (inputs, params) => {
  const a=requireInput(inputs,'a'), b=requireInput(inputs,'b');
  const mask=shapeMask(inputs.mask,params??{});
  const blend=clamp(Number(params?.blend ?? 0.5));
  if (a.kind === 'pbr-material' || b.kind === 'pbr-material')
    return bakePbrPair(a,b,mask,blend);
  return mergeMaterialData(a,b,mask,{...params,blend});
};
