// @ts-check
/** Pure vector-field resampling. Both signed components use the same sampling grid.
 * Experimental utility; not a blanket native eligibility approval.
 */
import { resampleScalarRaster } from './raster-resample.js';
import { validateTypedResult } from '../core/typed-results.js';

export function resampleVectorRaster(source, width, height, { method = 'bilinear', grid = 'pixels' } = {}) {
  validateTypedResult('vector-field', source, 'vector resample source');
  if (source == null) throw new TypeError('vector resample requires a source');
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 2 || height < 2 || width > 4096 || height > 4096)
    throw new RangeError('vector resample target dimensions must be 2–4096');
  if (method !== 'bilinear' && method !== 'nearest') throw new TypeError('unsupported vector interpolation');
  for (const channel of [source.x, source.y]) {
    for (let i = 0; i < channel.length; i++) {
      if (!Number.isFinite(channel[i])) throw new TypeError('non-finite vector component');
    }
  }
  const x = resampleScalarRaster({width:source.width,height:source.height,data:source.x},width,height,{method,grid}).data;
  const y = resampleScalarRaster({width:source.width,height:source.height,data:source.y},width,height,{method,grid}).data;
  return {width,height,x,y};
}
