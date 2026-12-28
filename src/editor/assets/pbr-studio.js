import { validateTextureRecord } from './texture-policy.js';
import { openAssetStore } from './asset-store.js';
import { resolveAsset } from './asset-resolver.js';
export function flipNormalGreen(pixels) { for (let i = 1; i < pixels.length; i += 4)
    pixels[i] = 255 - pixels[i]; return pixels; }
async function directX(record) {
    await validateTextureRecord(record);
    const bitmap = await createImageBitmap(record.blob);
    try {
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(bitmap, 0, 0);
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
        flipNormalGreen(image.data);
        ctx.putImageData(image, 0, 0);
        const blob = await new Promise((ok, fail) => canvas.toBlob(b => b ? ok(b) : fail(Error('Normal conversion failed.')), 'image/png'));
        return resolveAsset({ blob }, 'data-url');
    }
    finally {
        bitmap.close();
    }
}
/** Resolve every PBR Set map into bounded, project-portable layer images. */
export async function resolvePbrLayer(record, { open = openAssetStore } = {}) {
    const mapping = { albedo: 'texture', normal: 'normalMap', roughness: 'roughnessMap', height: 'bumpMap', ao: 'aoMap', metallic: 'metallicMap' };
    const db = await open();
    try {
        const result = { pbrSetId: record.id, pbrSetName: record.name };
        for (const [channel, key] of Object.entries(mapping)) {
            const id = record.channels?.[channel];
            if (!id)
                continue;
            const image = await db.get(id);
            if (!image?.blob)
                throw Error(`Missing PBR image: ${channel}.`);
            result[key] = await encodeLayerImage(image, channel === 'normal' && record.normalConvention === 'directx');
            result[`${key}Name`] = image.name || null;
            result[`${key}AssetId`] = image.id;
            result[`${key}PbrAssetId`] = record.id;
        }
        return result;
    }
    finally {
        db.close();
    }
}
async function encodeLayerImage(record, flipGreen) {
    return flipGreen ? directX(record) : resolveAsset(record, 'data-url');
}
