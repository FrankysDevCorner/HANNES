export const MAX_TEXTURE_BYTES = 64 * 1024 * 1024;
export const MAX_TEXTURE_DIMENSION = 4096;
export function validateTextureSize(blob) {
  if (!blob?.size || blob.size > MAX_TEXTURE_BYTES) throw Error('Texture must be non-empty and no larger than 64 MiB.');
}
export function validateTextureDimensions(width, height) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || Math.max(width,height) > MAX_TEXTURE_DIMENSION) throw Error('Texture dimensions must be between 1 and 4096 pixels per axis.');
}
export async function validateTextureRecord(record) {
  validateTextureSize(record.blob);
  if (record.width && record.height) return validateTextureDimensions(record.width,record.height);
  const bitmap = await createImageBitmap(record.blob);
  try { validateTextureDimensions(bitmap.width,bitmap.height); } finally { bitmap.close(); }
}
