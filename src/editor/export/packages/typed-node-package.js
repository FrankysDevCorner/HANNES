import { heightmapToPng16, rgbaToPng8 } from '../heightmaps/heightmap-16bit.js';
import { createExportManifest, exportManifestFile } from '../shared/export-manifest.js';
import { zipFiles } from '../shared/zip-export.js';
import { materialExportData } from '../materials/material-export.js';
import { pbrFileStem } from '../materials/pbr-package.js';
import { extractMaterialData } from '../../../engine/nodes/materials/material-extract/implementation.js';
import { validateTypedResult } from '../../../engine/core/typed-results.js';
const utf8 = new TextEncoder();
const littleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
const scalarTypes = new Set(['heightmap', 'mask', 'scalar-field']);
const supportedTypes = new Set([...scalarTypes, 'vector-field', 'material', 'color-map']);
export const supportsNodeExportType = type => supportedTypes.has(type);
const safe = pbrFileStem;
const byteType = arr => arr instanceof Uint8Array || arr instanceof Uint8ClampedArray;
function rawBytes(arr) {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    if (littleEndian || arr.BYTES_PER_ELEMENT === 1)
        return bytes;
    const copy = bytes.slice(), n = arr.BYTES_PER_ELEMENT;
    for (let i = 0; i < copy.length; i += n)
        copy.subarray(i, i + n).reverse();
    return copy;
}
const rawExtension = arr => ({ Float32Array: 'f32', Float64Array: 'f64', Uint8Array: 'u8', Uint8ClampedArray: 'u8', Uint16Array: 'u16', Uint32Array: 'u32', Int8Array: 'i8', Int16Array: 'i16', Int32Array: 'i32' })[arr.constructor.name] ?? 'bin';
function rgbaImage(image) { return image && Number.isInteger(image.width) && Number.isInteger(image.height) && image.width > 0 && image.height > 0 && (image.rgba ?? image.data)?.length === image.width * image.height * 4; }
function tileLayout(map) {
    const m = map.metadata ?? {}, shared = !!m.seamlessTerrain;
    const grid = Number(shared ? m.seamlessTerrain.gridSize : m.gridSize);
    if (!Number.isInteger(grid) || grid < 2 || map.width !== map.height)
        return null;
    const stride = shared ? (map.width - 1) / grid : map.width / grid;
    if (!Number.isInteger(stride) || stride < 1 || (!shared && m.tileResolution !== stride))
        return null;
    return { gridSize: grid, tileResolution: stride + (shared ? 1 : 0), stride, sharedBorder: shared, origin: 'top-left', rowOrder: 'top-to-bottom' };
}
/** Export actual typed values. No reevaluation, no implicit normalization of raw channels. */
export function buildNodePackage({ node, definition, outputs, source = {}, maxBytes = 512 * 1024 * 1024 }) {
    const files = [], records = [], ports = [], warnings = [], paths = new Set();
    let total = 0;
    function add(path, data, info = {}) {
        if (paths.has(path))
            throw Error(`Duplicate export path: ${path}`);
        if (total + data.byteLength > maxBytes)
            throw Error('Export exceeds 512 MiB package budget. Reduce resolution or tile grid.');
        paths.add(path);
        total += data.byteLength;
        files.push({ name: path, data });
        records.push({ path, ...info });
        return path;
    }
    const json = (path, value, info) => add(path, utf8.encode(JSON.stringify(value, null, 2)), { encoding: 'JSON', ...info });
    const raw = (base, arr, info) => add(`${base}.${rawExtension(arr)}`, rawBytes(arr), { encoding: `${arr.constructor.name} little-endian`, length: arr.length, ...info });
    function image(base, img, info) {
        const pixels = img.rgba ?? img.data;
        if (!rgbaImage(img))
            throw Error(`Invalid image ${base}`);
        if (!byteType(pixels))
            throw Error(`Unsupported RGBA encoding ${base}`);
        return add(`${base}.png`, rgbaToPng8(img.width, img.height, pixels), { encoding: 'PNG RGBA8', width: img.width, height: img.height, ...info });
    }
    for (const [index, port] of definition.outputs.entries()) {
        const value = outputs.get(port.id), base = `${String(index + 1).padStart(2, '0')}-${safe(port.id)}`, info = { outputPort: port.id, outputType: port.type };
        if (!supportsNodeExportType(port.type))
            throw Error(`Unsupported output type ${port.type}`);
        if (value == null) {
            ports.push({ id: port.id, type: port.type, status: 'no-data' });
            continue;
        }
        validateTypedResult(port.type, value, port.id);
        const portRecord = { id: port.id, label: port.label ?? port.id, type: port.type, status: 'exported', width: value.width, height: value.height };
        ports.push(portRecord);
        const known = new WeakMap();
        function binary(path, arr, extra = {}) { if (known.has(arr))
            return known.get(arr); const file = raw(path, arr, { ...info, ...extra }); known.set(arr, file); return file; }
        function serialize(v, path) {
            if (ArrayBuffer.isView(v) && !(v instanceof DataView))
                return { file: binary(path, v), type: v.constructor.name, length: v.length, byteOrder: 'little-endian' };
            if (typeof v === 'number' && !Number.isFinite(v))
                return { nonFinite: String(v) };
            if (Array.isArray(v))
                return v.map((x, i) => serialize(x, `${path}/${i}`));
            if (v && typeof v === 'object')
                return Object.fromEntries(Object.entries(v).map(([k, x], i) => [k, serialize(x, `${path}/${i}-${safe(k)}`)]));
            return v;
        }
        function scalar(path, map) {
            const dims = { width: map.width, height: map.height };
            binary(`${path}/samples`, map.data, dims);
            let min = Infinity, max = -Infinity, nonFinite = 0;
            for (const v of map.data) {
                if (!Number.isFinite(v)) {
                    nonFinite++;
                    continue;
                }
                if (v < min)
                    min = v;
                if (v > max)
                    max = v;
            }
            add(`${path}/${port.id === 'heightmap' || port.id === 'terrain' ? 'height' : 'scalar'}.png`, heightmapToPng16(map), { ...info, ...dims, encoding: 'PNG 16-bit grayscale', range: '0..1 (clamped)', min: Number.isFinite(min) ? min : null, max: Number.isFinite(max) ? max : null, nonFinite });
            if (min < 0 || max > 1 || nonFinite)
                warnings.push(`${port.id}: PNG clamps values outside 0..1; original samples are in the binary file.`);
        }
        function materialLayers(meta, width, height) {
            const layers = meta?.materialLayers, maps = meta?.materialWeightMaps;
            if (!Array.isArray(layers) || !layers.length)
                return;
            if (!Array.isArray(maps) || maps.length !== layers.length || maps.some(m => m.length !== width * height)) {
                warnings.push(`${port.id}: no matching evaluated layer weights; layer settings retained in result.json.`);
                return;
            }
            // Procedural layers have no image assets to copy; bake their evaluated colors.
            // Do not substitute flat colors for image-backed materials in this synchronous exporter.
            if (!layers.some(layer => layer.texture || layer.aoMap || layer.roughnessMap || layer.metallicMap)) {
                const baked = materialExportData({ width, height, data: new Float32Array(width * height), metadata: meta });
                for (const [channel, rgba] of [['albedo', baked.colors], ['roughness', baked.roughness], ['metallic', baked.metallic]]) {
                    image(`${base}/materials/${channel}`, { width, height, rgba }, { ...info, channel, derived: true });
                }
            }
            for (let k = 0; k < maps.length; k++) {
                const weights = maps[k], path = `${base}/materials/layer-${String(k + 1).padStart(2, '0')}`;
                binary(`${path}/weights`, weights, { width, height, layerIndex: k });
                const normalized = Float32Array.from(weights, v => byteType(weights) ? v / 255 : v);
                add(`${path}/mask.png`, heightmapToPng16({ width, height, data: normalized }), { ...info, width, height, encoding: 'PNG 16-bit grayscale', layerIndex: k, layerName: layers[k].name });
            }
            for (let k = 0; k < maps.length; k += 4) {
                const rgba = new Uint8Array(width * height * 4);
                for (let i = 0; i < width * height; i++)
                    for (let c = 0; c < 4; c++) {
                        const a = maps[k + c];
                        rgba[i * 4 + c] = a ? Math.round(Math.max(0, Math.min(255, byteType(a) ? a[i] : a[i] * 255))) : 0;
                    }
                image(`${base}/materials/splat-${k / 4 + 1}`, { width, height, rgba }, { ...info, layerIndices: [0, 1, 2, 3].map(c => k + c < maps.length ? k + c : null) });
            }
        }
        if (scalarTypes.has(port.type)) {
            scalar(base, value);
            const meta = value.metadata ?? {};
            if (meta.materialLayers?.length) {
                const valid = meta.materialWeightMaps?.length === meta.materialLayers.length && meta.materialWeightMaps.every(m => m.length === value.data.length);
                const material = valid ? meta : extractMaterialData(value, true).metadata;
                materialLayers(material, value.width, value.height);
                if (!valid) {
                    portRecord.derivedLayerWeights = true;
                    warnings.push(`${port.id}: layer weights regenerated from elevation and layer settings.`);
                }
            }
            const layout = tileLayout(value);
            if (layout) {
                portRecord.tileLayout = layout;
                const { gridSize: g, tileResolution: n, stride } = layout;
                for (let y = 0; y < g; y++)
                    for (let x = 0; x < g; x++) {
                        const tile = new value.data.constructor(n * n);
                        for (let row = 0; row < n; row++) {
                            const start = (y * stride + row) * value.width + x * stride;
                            tile.set(value.data.subarray(start, start + n), row * n);
                        }
                        const path = `${base}/tiles/tile-r${String(y + 1).padStart(2, '0')}-c${String(x + 1).padStart(2, '0')}`;
                        add(`${path}.png`, heightmapToPng16({ width: n, height: n, data: tile }), { ...info, encoding: 'PNG 16-bit grayscale', width: n, height: n, tileRow: y, tileColumn: x });
                    }
            }
        }
        else if (port.type === 'vector-field') {
            const { width, height, x, y } = value;
            binary(`${base}/x`, x, { width, height, component: 'x' });
            binary(`${base}/y`, y, { width, height, component: 'y' });
            let peak = 0;
            for (let i = 0; i < x.length; i++) {
                const m = Math.hypot(x[i], y[i]);
                if (Number.isFinite(m))
                    peak = Math.max(peak, m);
            }
            const rgba = new Uint8Array(x.length * 4), mag = new Float32Array(x.length);
            for (let i = 0; i < x.length; i++) {
                const vx = x[i], vy = y[i], m = Math.hypot(vx, vy);
                if (Number.isFinite(m)) {
                    mag[i] = peak ? m / peak : 0;
                    rgba[i * 4] = Math.round(127.5 + 127.5 * (peak ? vx / peak : 0));
                    rgba[i * 4 + 1] = Math.round(127.5 + 127.5 * (peak ? vy / peak : 0));
                    rgba[i * 4 + 2] = Math.round(mag[i] * 255);
                }
                rgba[i * 4 + 3] = 255;
            }
            image(`${base}/vector-preview`, { width, height, rgba }, { ...info, previewOnly: true, scale: peak, channels: 'R signed X, G signed Y, B magnitude' });
            add(`${base}/magnitude.png`, heightmapToPng16({ width, height, data: mag }), { ...info, encoding: 'PNG 16-bit grayscale', width, height, previewOnly: true, scale: peak });
        }
        else if (port.type === 'color-map') {
            if (byteType(value.data))
                image(`${base}/color`, value, info);
            else
                warnings.push(`${port.id}: non-byte color data retained in binary form.`);
        }
        else if (value.kind === 'material')
            materialLayers(value.metadata, value.width, value.height);
        const layers = value.metadata?.materialLayers ?? value.materialLayers ?? [];
        for (const [k, layer] of layers.entries())
            for (const key of ['texture', 'normalMap', 'bumpMap', 'roughnessMap', 'metallicMap', 'aoMap']) {
                const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(layer[key] ?? '');
                if (!match)
                    continue;
                const data = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0));
                add(`${base}/textures/layer-${k + 1}-${key}.${match[1] === 'jpeg' ? 'jpg' : match[1]}`, data, { ...info, encoding: 'Original embedded image', layerIndex: k, channel: key });
            }
        const images = [['map-preview', value.metadata?.mapPreview], ['source-color', value.metadata?.sourceColorImage ?? value.sourceColorImage], ['normal', value.metadata?.normalMap], ['bump', value.metadata?.bumpMap], ['roughness', value.metadata?.roughnessMap], ...Object.entries(value.metadata?.terrainOutputPbr ?? {}).map(([k, v]) => [`pbr-${safe(k)}`, v]), ...Object.entries(value.maps ?? {}).map(([k, v]) => [`pbr-${safe(k)}`, v])];
        for (const [name, img] of images)
            if (img) {
                if (rgbaImage(img) && byteType(img.rgba ?? img.data))
                    image(`${base}/maps/${name}`, img, info);
                else
                    warnings.push(`${port.id}: ${name} has no valid byte RGBA image; original metadata retained.`);
            }
        portRecord.resultFile = json(`${base}/result.json`, serialize(value, `${base}/data`), info);
    }
    if (!ports.some(p => p.status === 'exported'))
        throw Error('No output data available. Connect required inputs and enable the node.');
    const manifest = createExportManifest({ category: 'node-outputs', assetType: 'node-output', name: node.title?.trim() || definition.label || node.type, source: { nodeId: node.id, nodeType: node.type, ...source }, files: records, details: { ports, warnings, coordinateConvention: 'Row-major; image rows top-to-bottom. Raw arrays retain original sample values and type.', tileNote: 'Tiles are cropped from the final mosaic; shared-border tiles repeat the boundary sample.' } });
    const manifestEntry = exportManifestFile(manifest);
    if (total + manifestEntry.data.length > maxBytes)
        throw Error('Export exceeds package budget.');
    return { bytes: zipFiles([...files, manifestEntry]), manifest };
}
