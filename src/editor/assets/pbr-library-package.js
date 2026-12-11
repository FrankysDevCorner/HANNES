import { pbrChannels } from './pbr-asset.js';
import { prepareTexture } from './asset-store.js';
import { zipFiles, readZipFiles } from '../export/shared/zip-export.js';
import { createExportManifest, exportManifestFile, isHannesExportManifest } from '../export/shared/export-manifest.js';
const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const mime = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };
const encoder = new TextEncoder(), decoder = new TextDecoder();
export async function exportPbrSet(record, db) {
    if (record?.kind !== 'pbr')
        throw Error('PBR Set no longer exists.');
    const files = [], channels = {};
    for (const key of pbrChannels) {
        if (!record.channels?.[key])
            continue;
        const image = await db.get(record.channels[key]);
        const suffix = ext[image?.blob?.type];
        if (!suffix)
            throw Error(`Missing or unsupported ${key} texture.`);
        const path = `textures/${key}.${suffix}`;
        channels[key] = path;
        files.push({ name: path, data: new Uint8Array(await image.blob.arrayBuffer()) });
    }
    if (!files.length)
        throw Error('Assign at least one texture.');
    files.unshift({ name: 'pbr.json', data: encoder.encode(JSON.stringify({ name: record.name, category: record.category, tags: record.tags, normalConvention: record.normalConvention, channels }, null, 2)) });
    const manifest = createExportManifest({ category: 'pbr-sets', assetType: 'pbr-set', name: record.name, files: files.map(f => ({ path: f.name })) });
    const zip = zipFiles([exportManifestFile(manifest), ...files]);
    if (zip.size > 130 * 1024 * 1024)
        throw Error('PBR package exceeds 130 MiB.');
    return zip;
}
export async function importPbrSet(entries, db, prepare = prepareTexture) {
    const manifest = JSON.parse(decoder.decode(entries.get('manifest.json')));
    if (!isHannesExportManifest(manifest) || manifest.category !== 'pbr-sets' || manifest.assetType !== 'pbr-set')
        throw Error('Unsupported PBR package.');
    const data = JSON.parse(decoder.decode(entries.get('pbr.json')));
    if (typeof data.name !== 'string' || !data.name.trim() || !['opengl', 'directx'].includes(data.normalConvention))
        throw Error('Invalid PBR metadata.');
    const channels = {}, images = [];
    for (const [key, path] of Object.entries(data.channels || {})) {
        if (!pbrChannels.includes(key) || typeof path !== 'string' || !new RegExp(`^textures/${key}\\.(png|jpg|webp)$`).test(path) || !entries.has(path))
            throw Error('Invalid PBR channel.');
        const image = await prepare(new File([entries.get(path)], path.split('/').pop(), { type: mime[path.split('.').pop()] }));
        images.push(image);
        channels[key] = image.id;
    }
    if (!images.length)
        throw Error('PBR package has no textures.');
    for (const image of images)
        await db.add(image);
    const result = await db.savePbr({ ...data, channels });
    if (result.error)
        throw Error(result.error);
    return result.asset;
}
