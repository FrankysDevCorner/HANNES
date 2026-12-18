import {validateTextureRecord} from './texture-policy.js';
// Bridge library originals to the existing engine image formats.
// Bounded shared cache of immutable, content-addressed conversion results.
const conversions = new Map();
const MAX_ENTRIES = 32;
export async function resolveAsset(record, format, decode = decodePixels) {
  if (!record?.blob) throw new Error('Asset no longer exists. Reimport the original file.');
  if (!/^sha256:[a-f0-9]{64}$/.test(record.id ?? '') || decode !== decodePixels)
    return convert(record, format, decode);
  const key = `${record.id}:${record.blob.type}:${format}`;
  if (conversions.has(key)) {
    const pending = conversions.get(key); conversions.delete(key); conversions.set(key,pending); return pending;
  }
  const pending = convert(record,format,decode);
  if(record.blob.size > 1024 * 1024) return pending;
  conversions.set(key,pending);
  if(conversions.size>MAX_ENTRIES) conversions.delete(conversions.keys().next().value);
  try { return await pending; } catch(error) { if(conversions.get(key)===pending)conversions.delete(key); throw error; }
}
async function convert(record, format, decode) {
  if (!record?.blob) throw new Error('Asset no longer exists. Reimport the original file.');
  if (format === 'pixels') return decode(record.blob);
  if (format !== 'data-url') throw new Error('Unknown asset format.');
  await validateTextureRecord(record);
  const bytes = new Uint8Array(await record.blob.arrayBuffer());
  return `data:${record.blob.type};base64,${encodeBytes(bytes)}`;
}
export function encodeBytes(bytes) {
  let text=''; for(let i=0;i<bytes.length;i+=8192) text+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(text);
}
export async function decodePixels(blob) {
  const bitmap=await createImageBitmap(blob);
  try {
    const scale=Math.min(1,1024/Math.max(bitmap.width,bitmap.height));
    const width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0,width,height);
    return `${width}:${height}:${encodeBytes(ctx.getImageData(0,0,width,height).data)}`;
  } finally {bitmap.close();}
}
export function referencesAsset(value,id) {
  if (!value || typeof value!=='object') return false;
  return Object.entries(value).some(([key,child])=> ((key.endsWith('AssetId')||key==='pbrSetId')&&child===id)||referencesAsset(child,id));
}
