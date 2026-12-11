export function craterStampHeightmap(field, { x = 0.5, y = 0.5, radius = 0.18, depth = 0.2, rimHeight = 0.06, strength = 1 } = {}) {
    if (!field || !Number.isInteger(field.width) || !Number.isInteger(field.height) || field.width < 1 || field.height < 1 || !(field.data instanceof Float32Array) || field.data.length !== field.width * field.height)
        throw new TypeError('crater stamp requires a valid heightmap');
    for (const [name, value] of Object.entries({ x, y, radius, depth, rimHeight, strength }))
        if (!Number.isFinite(value) || value < 0 || value > 1)
            throw new RangeError(`${name} must be between 0 and 1`);
    if (radius === 0)
        throw new RangeError('radius must be greater than zero');
    const { width, height } = field, data = new Float32Array(field.data);
    for (let row = 0; row < height; row++)
        for (let col = 0; col < width; col++) {
            const r = Math.hypot((col / Math.max(1, width - 1) - x) / radius, (row / Math.max(1, height - 1) - y) / radius);
            if (r >= 1.3)
                continue;
            const bowl = r < 1 ? -depth * (1 - r * r) ** 2 : 0;
            const rim = rimHeight * Math.exp(-(((r - 0.93) / 0.13) ** 2));
            const fade = r <= 1 ? 1 : Math.max(0, (1.3 - r) / 0.3);
            const i = row * width + col;
            data[i] = Math.max(0, Math.min(1, field.data[i] + (bowl + rim) * fade * strength));
        }
    return { width, height, data, metadata: { ...field.metadata, operation: 'crater-stamp', x, y, radius, depth, rimHeight, strength } };
}
