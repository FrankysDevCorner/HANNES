/** Edit material distribution channels without modifying terrain geometry. */
const clamp = (value) =>
  Math.max(0, Math.min(1, Number.isFinite(Number(value)) ? Number(value) : 0));
export function maskMaterialData(material, mask, parameters = {}) {
  if (
    material?.kind !== "material" ||
    !Number.isInteger(material.width) ||
    !Number.isInteger(material.height) ||
    material.width < 1 ||
    material.height < 1 ||
    !Array.isArray(material.metadata?.materialLayers) ||
    !Array.isArray(material.metadata?.materialWeightMaps) ||
    material.metadata.materialLayers.length !== material.metadata.materialWeightMaps.length ||
    !material.metadata.materialLayers.length
  )
    throw new TypeError("material mask requires material distribution weight maps");
  const size = material.width * material.height;
  if (material.metadata.materialWeightMaps.some((map) => !map || map.length !== size))
    throw new RangeError("material mask weight map resolution must match material");
  if (
    !mask ||
    mask.width !== material.width ||
    mask.height !== material.height ||
    mask.data?.length !== size
  )
    throw new RangeError("material mask input resolution must match material");
  const count = material.metadata.materialLayers.length;
  const channels = String(parameters.channels ?? "1").trim();
  if (channels && !/^\d+(\s*,\s*\d+)*$/.test(channels)) throw new RangeError("invalid material mask channels");
  const selected = channels ? [...new Set(channels.split(",").map(value => Number(value) - 1))] : [];
  if (selected.some((i) => !Number.isInteger(i) || i < 0 || i >= count))
    throw new RangeError("material mask channel out of range");
  const operation = parameters.operation ?? "Multiply";
  if (!["Multiply", "Add", "Replace", "Erase"].includes(operation))
    throw new RangeError("unsupported material mask operation");
  const strength = clamp(parameters.strength ?? 1);
  const maps = material.metadata.materialWeightMaps.map((map) => Uint8Array.from(map));
  for (let i = 0; i < size; i++) {
    const m = clamp(mask.data[i]);
    for (const k of selected) {
      const old = maps[k][i];
      const next =
        operation === "Multiply"
          ? old * (1 - strength + strength * m)
          : operation === "Erase"
            ? old * (1 - strength * m)
          : operation === "Add"
            ? old + 255 * strength * m
            : old * (1 - strength) + 255 * m * strength;
      maps[k][i] = Math.round(Math.max(0, Math.min(255, next)));
    }
    if (strength > 0 && parameters.normalize === true && selected.length) {
      const total = maps.reduce((sum, map) => sum + map[i], 0);
      if (total > 0) for (const map of maps) map[i] = Math.round((map[i] * 255) / total);
    }
  }
  return {
    ...material,
    metadata: { ...structuredClone(material.metadata), materialWeightMaps: maps },
  };
}
