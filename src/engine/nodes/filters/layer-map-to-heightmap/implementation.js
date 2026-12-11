const palette = [[36, 99, 217], [50, 168, 82], [230, 193, 90], [154, 88, 52], [238, 238, 238]];
const elevations = [0, 0.25, 0.5, 0.75, 1];
function decodeColor(r, g, b) {
    let bestDistance = Infinity, bestHeight = 0;
    for (let i = 0; i < palette.length - 1; i++) {
        const a = palette[i], bColor = palette[i + 1], dr = bColor[0] - a[0], dg = bColor[1] - a[1], db = bColor[2] - a[2];
        const length = dr * dr + dg * dg + db * db;
        const t = Math.max(0, Math.min(1, ((r - a[0]) * dr + (g - a[1]) * dg + (b - a[2]) * db) / length));
        const er = r - (a[0] + dr * t), eg = g - (a[1] + dg * t), eb = b - (a[2] + db * t), distance = er * er + eg * eg + eb * eb;
        if (distance < bestDistance) {
            bestDistance = distance;
            bestHeight = elevations[i] + (elevations[i + 1] - elevations[i]) * t;
        }
    }
    return bestHeight;
}
export function layerMapToHeightmap(field) {
    const { width, height } = field ?? {};
    const image = field?.metadata?.sourceColorImage;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || !image || !Number.isInteger(image.width) || !Number.isInteger(image.height) || image.width < 1 || image.height < 1 || image.data?.length !== image.width * image.height * 4)
        throw new TypeError("Layer Map to Heightmap requires a color Layer Map. Connect a Heightmap to Layer Map node or a compatible color map.");
    const data = new Float32Array(width * height);
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const sx = Math.min(image.width - 1, Math.floor((x + 0.5) * image.width / width));
            const sy = Math.min(image.height - 1, Math.floor((y + 0.5) * image.height / height));
            const i = (sy * image.width + sx) * 4;
            data[y * width + x] = decodeColor(image.data[i], image.data[i + 1], image.data[i + 2]);
        }
    const metadata = { ...(field.metadata ?? {}) };
    delete metadata.sourceColorImage;
    delete metadata.sourceColorProjection;
    delete metadata.layerMap;
    delete metadata.materialLayers;
    delete metadata.materialWeightMaps;
    metadata.kind = "heightmap";
    metadata.operation = "layer-map-to-heightmap";
    return { width, height, data, metadata };
}
