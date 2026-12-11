export function thumbnailSize(width, height, max = 128) { const scale = Math.min(1, max / Math.max(width, height)); return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }; }
export async function makeThumbnail(blob) { const bitmap = await createImageBitmap(blob); try {
    const canvas = document.createElement('canvas');
    Object.assign(canvas, thumbnailSize(bitmap.width, bitmap.height));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Thumbnail encoding failed.')), 'image/png'));
}
finally {
    bitmap.close();
} }
export function assetMetadata({ name, category, tags }) { return { name: String(name ?? '').trim() || 'Texture', category: String(category ?? '').trim(), tags: [...new Set((Array.isArray(tags) ? tags : String(tags ?? '').split(',')).map(t => String(t).trim()).filter(Boolean))] }; }
export function selectAssets(assets, query = '', category = '', sort = 'name') { const q = query.toLowerCase().trim(); return assets.filter(a => (!category || a.category === category) && [a.name, a.category, ...(a.tags || [])].join(' ').toLowerCase().includes(q)).sort((a, b) => (sort === 'resolution' ? (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0) : sort === 'date' ? b.createdAt - a.createdAt : 0) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true })); }
