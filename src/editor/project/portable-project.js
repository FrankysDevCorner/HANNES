import { PROJECT_VERSION } from './project.js';
import { zipFiles, crc32 } from '../export/shared/zip-export.js';
import { prepareTexture } from '../assets/asset-store.js';
import { makePbrAsset } from '../assets/pbr-asset.js';
import { assetMetadata } from '../assets/asset-visual.js';
import { decodeSnapshotProject, MAX_PROJECT_BYTES } from './snapshots.js';
import { createExportManifest, isHannesExportManifest } from '../export/shared/export-manifest.js';
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
const limit = 512 * 1024 * 1024;
const validId = id => typeof id === 'string' && /^(sha256:[a-f0-9]{64}|pbr:[a-f0-9-]{36})$/.test(id);
export function projectAssetIds(doc) {
    const ids = new Set();
    function walk(value) {
        if (!value || typeof value !== 'object') return;
        for (const [key, child] of Object.entries(value)) {
            if (key.endsWith('AssetId') && child) {
                if (!validId(child)) throw Error('Invalid asset ID in project.');
                ids.add(child);
            } else {
                walk(child);
            }
        }
    }
    function collect(project) {
        walk(project.graph);
        walk(project.groups);
    }
    collect(doc);
    for (const snapshot of doc.snapshots ?? []) collect(snapshot.project);
    return ids;
}
// Read only the stored ZIP dialect produced by our existing exporter. Verify both directories and CRC.
export function readPortableZip(bytes) {
    if (bytes.length < 22 || bytes.length > limit)
        throw Error('Invalid portable ZIP size.');
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), u16 = p => v.getUint16(p, true), u32 = p => v.getUint32(p, true), end = bytes.length - 22;
    const check = (ok) => { if (!ok)
        throw Error('Invalid or unsupported portable ZIP.'); };
    check(u32(end) === 0x06054b50 && u16(end + 4) === 0 && u16(end + 6) === 0 && u16(end + 20) === 0 && u16(end + 8) === u16(end + 10));
    const start = u32(end + 16);
    check(start + u32(end + 12) === end);
    let p = start, offset = 0;
    const files = new Map();
    for (let i = 0; i < u16(end + 10); i++) {
        check(p + 46 <= end && u32(p) === 0x02014b50 && u16(p + 8) === 0x800 && u16(p + 10) === 0 && u16(p + 30) === 0 && u16(p + 32) === 0 && u16(p + 34) === 0);
        const n = u16(p + 28), size = u32(p + 24), crc = u32(p + 16);
        check(p + 46 + n <= end && u32(p + 20) === size && u32(p + 42) === offset && offset + 30 <= start);
        const name = dec.decode(bytes.subarray(p + 46, p + 46 + n));
        check(/^(project\.json|manifest\.json|assets\/[a-f0-9]{64})$/.test(name) && !files.has(name));
        check(u32(offset) === 0x04034b50 && u16(offset + 6) === 0x800 && u16(offset + 8) === 0 && u32(offset + 14) === crc && u32(offset + 18) === size && u32(offset + 22) === size && u16(offset + 26) === n && u16(offset + 28) === 0);
        const dataStart = offset + 30 + n;
        check(dataStart + size <= start && dec.decode(bytes.subarray(offset + 30, dataStart)) === name);
        const data = bytes.subarray(dataStart, dataStart + size);
        check(crc32(data) === crc);
        files.set(name, data);
        offset = dataStart + size;
        p += 46 + n;
    }
    check(p === end && offset === start);
    return files;
}
const path = id => 'assets/' + id.slice(7);
async function verified(record, decode) { const file = new Blob([record.blob], { type: record.mime }); const image = await prepareTexture(file, decode); if (image.id !== record.id || image.width !== record.width || image.height !== record.height || image.size !== record.size)
    throw Error(`Corrupt asset: ${record.id}`); return { ...image, ...assetMetadata(record) }; }
function pbr(record, images) { if (!validId(record.id) || !record.id.startsWith('pbr:'))
    throw Error('Invalid PBR ID.'); const result = makePbrAsset(record, images, record); if (Object.keys(record.channels || {}).length !== Object.keys(result.channels).length)
    throw Error('Invalid PBR channels.'); return result; }
export async function exportPortableProject(text, store, { decode } = {}) {
    const ids = projectAssetIds(decodeSnapshotProject(text));
    const records = new Map();
    for (const id of ids) {
        const a = await store.get(id);
        if (!a || a.id !== id)
            throw Error(`Missing asset: ${id}`);
        records.set(id, a);
        if (a.kind === 'pbr')
            for (const child of Object.values(a.channels || {}))
                ids.add(child);
    }
    const entries = [{ name: 'project.json', data: enc.encode(text) }], manifest = [];
    let total = entries[0].data.length;
    for (const a of records.values()) {
        if (a.kind === 'pbr') {
            manifest.push(pbr(a, [...records.values()]));
            continue;
        }
        const { blob, ...meta } = await verified(a, decode);
        total += blob.size;
        if (total > limit)
            throw Error('Portable project exceeds 512 MiB.');
        manifest.push(meta);
        entries.push({ name: path(a.id), data: new Uint8Array(await blob.arrayBuffer()) });
    }
    const portableManifest = createExportManifest({ category: 'projects', assetType: 'portable-project', name: 'HANNES Project', source: {}, files: entries.map(entry => ({ path: entry.name })), details: { portableFormat: 'hannes-portable', portableVersion: PROJECT_VERSION, assets: manifest } });
    entries.push({ name: 'manifest.json', data: enc.encode(JSON.stringify(portableManifest)) });
    const zip = zipFiles(entries);
    if (zip.size > limit)
        throw Error('Portable project exceeds 512 MiB.');
    return zip;
}
export async function importPortableProject(bytes, store, { decode } = {}) {
    const files = readPortableZip(bytes);
    if (!files.has('project.json') || !files.has('manifest.json'))
        throw Error('Missing project or manifest.');
    if (files.get('project.json').length > MAX_PROJECT_BYTES)
        throw Error('Project exceeds 32 MB.');
    const loaded = decodeSnapshotProject(dec.decode(files.get('project.json')));
    const ids = projectAssetIds(loaded);
    let manifest;
    try {
        manifest = JSON.parse(dec.decode(files.get('manifest.json')));
    } catch {
        throw Error('Cannot read the portable project manifest. Choose an intact HANNES project ZIP.');
    }
    const isStandard = isHannesExportManifest(manifest) && manifest.category === 'projects' && manifest.assetType === 'portable-project';
    if (!isStandard || manifest.portableFormat !== 'hannes-portable' || manifest.portableVersion !== PROJECT_VERSION)
        throw Error('Unsupported portable manifest.');
    const assets = manifest.assets;
    if (!Array.isArray(assets))
        throw Error('Invalid portable asset manifest.');
    const records = new Map();
    for (const a of assets) {
        if (!validId(a?.id) || records.has(a.id) || !['texture', 'pbr'].includes(a.kind))
            throw Error('Invalid asset manifest.');
        records.set(a.id, a);
    }
    for (const id of ids) {
        const a = records.get(id);
        if (!a)
            throw Error(`Missing asset: ${id}`);
        if (a.kind === 'pbr')
            for (const child of Object.values(a.channels || {}))
                ids.add(child);
    }
    if (ids.size !== records.size)
        throw Error('Unexpected assets in manifest.');
    const images = [], materials = [];
    for (const a of records.values()) {
        if (a.kind === 'pbr')
            continue;
        if (!a.id.startsWith('sha256:') || !files.has(path(a.id)))
            throw Error(`Missing image: ${a.id}`);
        images.push(await verified({ ...a, blob: new Blob([files.get(path(a.id))], { type: a.mime }) }, decode));
    }
    if (files.size !== images.length + 2)
        throw Error('Unexpected ZIP entries.');
    for (const a of records.values())
        if (a.kind === 'pbr')
            materials.push(pbr(a, images));
    const pending = [];
    for (const a of [...images, ...materials]) {
        const old = await store.get(a.id);
        if (!old) {
            pending.push(a);
            continue;
        }
        if (old.kind !== a.kind)
            throw Error(`Asset conflict: ${a.id}`);
        if (a.kind === 'texture')
            await verified(old, decode);
        else if (old.normalConvention !== a.normalConvention || Object.keys({ ...old.channels, ...a.channels }).some(k => old.channels[k] !== a.channels[k]))
            throw Error(`PBR conflict: ${a.id}. Existing library unchanged.`);
    }
    await store.addPortable(pending);
    return { loaded, added: pending.length, reused: records.size - pending.length };
}
