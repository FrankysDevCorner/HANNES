// Common Studio/Game terrain texture budget. The core resolution excludes
// eight neighbouring texels on each side, used for filtering near seams.
export const CHUNK_TEXTURE_RESOLUTIONS = Object.freeze([0,256,512,1024,2048]);
export const CHUNK_TEXTURE_GUTTER = 8;
export const MAX_TERRAIN_TEXTURE_PIXELS = 64 * 1024 * 1024;
export const MAX_TERRAIN_TEXTURE_IMAGES = 256 * 3;
export const MAX_TERRAIN_GLB_BYTES = 128 * 1024 * 1024;
export const CHUNK_TEXTURE_FEATURE = 'terrain-chunk-textures-v1';

export function validateChunkTextureResolution(value) {
  if (!CHUNK_TEXTURE_RESOLUTIONS.includes(value)) throw Error('Invalid terrain texture resolution.');
  return value;
}
export function chunkTextureSide(resolution) {
  validateChunkTextureResolution(resolution);
  return resolution + 2 * CHUNK_TEXTURE_GUTTER;
}
export function texturePixelCount(columns, rows, resolution, channels) {
  return columns * rows * chunkTextureSide(resolution) ** 2 * channels;
}
// Auto is a project preference. Only numeric core sizes reach GLB encoding.
export const AUTO_TEXTURE = 'auto';
export function validateTextureChoice(value) {
  return value===AUTO_TEXTURE ? value : validateChunkTextureResolution(value);
}
export function fitsChunkTextures(columns,rows,resolution,channels) {
  return columns*rows*channels<=MAX_TERRAIN_TEXTURE_IMAGES &&
    texturePixelCount(columns,rows,resolution,channels)<=MAX_TERRAIN_TEXTURE_PIXELS;
}
export function recommendedResolution(columns,rows,channels=3) {
  if(!channels)return 0;
  // Include all filtering borders. Use the same limits as the encoder.
  return CHUNK_TEXTURE_RESOLUTIONS.findLast(size=>size>0 && fitsChunkTextures(columns,rows,size,channels)) ?? 0;
}
export function checkChunkTextureBudget(columns, rows, resolution, channels) {
  const pixels=texturePixelCount(columns,rows,resolution,channels);
  if(!fitsChunkTextures(columns,rows,resolution,channels)) {
    const best=recommendedResolution(columns,rows,channels);
    const tip=best ? `Choose Auto (${best} px) or Shared texture.` : 'Choose Shared texture.';
    throw Error(`${resolution} px per chunk exceeds the texture budget for ${columns} × ${rows} chunks. ${tip} Limit: 64 Mi pixels and 768 images including borders.`);
  }
  return pixels;
}
