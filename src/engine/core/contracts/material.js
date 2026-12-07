import { rasterSize, numericChannel } from './raster.js';

function validImage(image, channel) {
  const count = rasterSize(image, 1);
  return count !== null && Number.isSafeInteger(count * 4) && numericChannel(image[channel], count * 4);
}

export function validMaterial(value) {
  if (value?.kind === 'pbr-material') {
    const maps = value.maps;
    return !!maps && typeof maps === 'object' && !Array.isArray(maps) &&
      Object.values(maps).every(image => validImage(image, 'rgba')) &&
      (value.sourceColorImage == null || validImage(value.sourceColorImage, 'data'));
  }
  if (value?.kind !== 'material') return false;
  const count = rasterSize(value, 1);
  const {materialLayers: layers, materialWeightMaps: maps} = value.metadata ?? {};
  return count !== null && Array.isArray(layers) && layers.length > 0 &&
    (maps === undefined || (Array.isArray(maps) && maps.length === layers.length &&
      maps.every(map => numericChannel(map, count))));
}
