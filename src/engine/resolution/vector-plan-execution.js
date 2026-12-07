/** Execute a validated explicit vector-field resampling boundary.
 * This adapter deliberately does not grant general native node eligibility.
 */
import { resampleVectorRaster } from './vector-raster-resample.js';
import { validateTypedResult } from '../core/typed-results.js';

export function executeVectorResolutionBoundary(plan, source, { cache = null } = {}) {
  if (!plan?.valid || !Array.isArray(plan.operations) ||
      plan.operations.some(op => op.semantic !== 'vector-field'))
    throw new TypeError('requires a valid vector-field resolution plan');
  const boundaries = plan.operations.filter(op => op.action === 'resample');
  if (boundaries.length !== 1 || !['evaluate-default','evaluate-native'].includes(plan.operations[0]?.action))
    throw new Error('only one explicit vector-field resampling boundary is supported');
  const boundary = boundaries[0];
  if (!['bilinear','nearest'].includes(boundary.resampleMethod))
    throw new TypeError('vector boundary requires an explicit interpolation policy');
  validateTypedResult('vector-field', source, 'vector boundary input');
  if (source.width !== plan.operations[0].effectiveWidth || source.height !== plan.operations[0].effectiveHeight)
    throw new RangeError('source dimensions disagree with planned upstream resolution');
  const key = JSON.stringify([boundary.cacheIdentity, boundary.resampleMethod, source.width, source.height]);
  // A cached raster must never be returned by reference to another branch.
  const cached = cache?.get(key);
  if (cached && cached.source === source) return clone(cached.result);
  const result = resampleVectorRaster(source,boundary.effectiveWidth,boundary.effectiveHeight,{method:boundary.resampleMethod});
  cache?.set(key,{source,result:clone(result)});
  return result;
}
function clone(value) { return {...value,x:new Float32Array(value.x),y:new Float32Array(value.y)}; }
