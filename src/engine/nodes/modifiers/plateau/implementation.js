export function plateauHeightmap(field, { level = 0.65, range = 0.25, softness = 0.3, strength = 1 } = {}) {
    if (!field || !Number.isInteger(field.width) || !Number.isInteger(field.height) || field.width < 1 || field.height < 1 || !(field.data instanceof Float32Array) || field.data.length !== field.width * field.height)
        throw new TypeError('plateau requires a valid heightmap');
    for (const [name, value] of Object.entries({ level, range, softness, strength }))
        if (!Number.isFinite(value) || value < 0 || value > 1)
            throw new RangeError(`${name} must be between 0 and 1`);
    const data = new Float32Array(field.data), half = range / 2;
    for (let i = 0; i < data.length; i++) {
        const h = field.data[i], d = Math.abs(h - level), inner = half * (1 - softness), outer = half * (1 + softness);
        const t = outer <= inner ? (d <= half ? 1 : 0) : Math.max(0, Math.min(1, (outer - d) / (outer - inner)));
        const weight = t * t * (3 - 2 * t);
        data[i] = h + (level - h) * weight * strength;
    }
    return { width: field.width, height: field.height, data, metadata: { ...field.metadata, operation: 'plateau', level, range, softness, strength } };
}
