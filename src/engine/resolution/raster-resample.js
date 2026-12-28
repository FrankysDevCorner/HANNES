// @ts-check
/** Pure raster interpolation. Pixel centres retain the legacy explicit Resample convention. */
const validSize = n => Number.isSafeInteger(n) && n >= 1;
export function resampleScalarRaster(source, width, height, { method = 'bilinear', grid = 'pixels' } = {}) {
  if (!source || !validSize(source.width) || !validSize(source.height) || !validSize(width) || !validSize(height)) throw new TypeError('invalid raster dimensions');
  if (!source.data || source.data.length !== source.width * source.height) throw new TypeError('scalar raster data length mismatch');
  if (!['bilinear','nearest'].includes(method)) throw new TypeError('unsupported scalar interpolation');
  if (!['pixels','vertices'].includes(grid)) throw new TypeError('unsupported sampling grid');
  const output = new Float32Array(width * height);
  const sw = source.width, sh = source.height, data = source.data;
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    const sx = grid === 'vertices' && width > 1 ? x*(sw-1)/(width-1) : Math.max(0,Math.min(sw-1,(x+.5)*sw/width-.5));
    const sy = grid === 'vertices' && height > 1 ? y*(sh-1)/(height-1) : Math.max(0,Math.min(sh-1,(y+.5)*sh/height-.5));
    if (method === 'nearest') {
      output[y*width+x] = data[Math.round(sy)*sw+Math.round(sx)];
    } else {
      const x0=Math.floor(sx), y0=Math.floor(sy), x1=Math.min(sw-1,x0+1), y1=Math.min(sh-1,y0+1);
      const fx=sx-x0, fy=sy-y0;
      const a=data[y0*sw+x0]*(1-fx)+data[y0*sw+x1]*fx;
      const b=data[y1*sw+x0]*(1-fx)+data[y1*sw+x1]*fx;
      output[y*width+x]=a*(1-fy)+b*fy;
    }
  }
  return {...source,width,height,data:output};
}
