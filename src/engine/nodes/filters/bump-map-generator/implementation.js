export function generateBumpMap(field, { strength = 1, invert = false } = {}) {
    if (!field || !Number.isInteger(field.width) || !Number.isInteger(field.height) || field.width < 1 || field.height < 1 || field.data?.length !== field.width * field.height)
        throw new TypeError("Bump Map Generator requires a scalar field");
    if (!Number.isFinite(strength) || strength < 0 || strength > 10)
        throw new RangeError("Invalid bump parameters");
    const data = new Float32Array(field.data.length), rgba = new Uint8ClampedArray(data.length * 4);
    for (let i = 0; i < data.length; i++) {
        const raw = Number.isFinite(field.data[i]) ? field.data[i] : 0;
        const value = Math.max(0, Math.min(1, 0.5 + (raw - 0.5) * strength));
        data[i] = invert ? 1 - value : value;
        const v = Math.round(data[i] * 255);
        rgba.set([v, v, v, 255], i * 4);
    }
    return { width: field.width, height: field.height, data, metadata: { ...field.metadata, bumpMap: { width: field.width, height: field.height, rgba }, generator: "bump-map-generator" } };
}
