export function generateRoughnessMap(field, { minRoughness = 0.15, maxRoughness = 0.95, contrast = 1, invert = false } = {}) {
    if (!field || !Number.isInteger(field.width) || !Number.isInteger(field.height) || field.width < 1 || field.height < 1 || field.data?.length !== field.width * field.height)
        throw new TypeError("Roughness Map Generator requires a scalar field");
    if (![minRoughness, maxRoughness, contrast].every(Number.isFinite) || minRoughness < 0 || maxRoughness > 1 || contrast < 0 || contrast > 5)
        throw new RangeError("Invalid roughness parameters");
    const low = Math.min(minRoughness, maxRoughness), high = Math.max(minRoughness, maxRoughness);
    const data = new Float32Array(field.data.length), rgba = new Uint8ClampedArray(data.length * 4);
    for (let i = 0; i < data.length; i++) {
        const raw = Number.isFinite(field.data[i]) ? field.data[i] : 0;
        const factor = Math.max(0, Math.min(1, 0.5 + (raw - 0.5) * contrast));
        data[i] = low + (high - low) * (invert ? 1 - factor : factor);
        const v = Math.round(data[i] * 255);
        rgba.set([v, v, v, 255], i * 4);
    }
    return { width: field.width, height: field.height, data, metadata: { ...field.metadata, roughnessMap: { width: field.width, height: field.height, rgba }, generator: "roughness-map-generator" } };
}
