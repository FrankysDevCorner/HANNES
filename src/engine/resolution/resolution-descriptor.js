// @ts-check
/** Compact dimensions only; never retain or transfer raster buffers for readouts. */
export function resolutionDescriptor(value) {
  const dimensions = image => Number.isSafeInteger(image?.width) && Number.isSafeInteger(image?.height)
    && image.width > 0 && image.height > 0 ? {width:image.width,height:image.height} : null;
  const raster = dimensions(value);
  if (raster) return raster;
  if (value?.kind !== 'pbr-material') return null;
  const maps = Object.fromEntries([
    ['albedo',value.sourceColorImage],
    ...Object.entries(value.maps ?? {}).filter(([key])=>key !== 'albedo'),
  ].map(([key,image])=>[key,dimensions(image)]).filter(([,size])=>size));
  const sizes = Object.values(maps);
  if (!sizes.length) return null;
  return {maps,...(sizes.every(size=>size.width===sizes[0].width && size.height===sizes[0].height) ? sizes[0] : {})};
}
export function portResolutions(entries) {
  return Object.fromEntries(entries.map(([port,value])=>[port,resolutionDescriptor(value)]).filter(([,size])=>size));
}
