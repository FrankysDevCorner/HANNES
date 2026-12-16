import { requireInput } from '../../shared/adapters/require-input.js';
import { resizeRaster } from '../../../resolution/node-resolution-policy.js';
/** Safe main-thread/worker parity: use the same registered executor in both paths. */
export function execute(inputs, parameters = {}) {
  const source = requireInput(inputs, 'heightmap');
  const resolution = parameters.resolution ?? 512;
  const mode = parameters.mode ?? 'existing';
  const method = parameters.method ?? 'bilinear';
  if (mode !== 'existing') throw new RangeError('Native resampling is not available in the main editor yet');
  if (!Number.isSafeInteger(resolution) || resolution < 2 || resolution > 4096)
    throw new RangeError('Target resolution must be an integer between 2 and 4096');
  if (!source.data || source.data.length !== source.width * source.height) throw new RangeError('scalar raster data length mismatch');
  if (!['nearest','bilinear'].includes(method)) throw new RangeError('Unsupported interpolation method');
  return resizeRaster(source, resolution, resolution, {method,grid:'pixels'});
}
