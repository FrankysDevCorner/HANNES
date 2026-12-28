// @ts-check
/** Structured-clone-safe experimental result envelope. No implicit conversions. */
import { validateTypedResult } from '../core/typed-results.js';

const rasterTypes = new Set(['heightmap', 'mask', 'scalar-field', 'color-map', 'vector-field']);

export function serializeTypedWorkerResult(value, type = 'heightmap') {
  if (!rasterTypes.has(type)) throw new TypeError(`unsupported worker result type: ${type}`);
  if (value == null) throw new TypeError('missing worker raster');
  validateTypedResult(type, value, 'worker result');
  const {width, height} = value;
  return type === 'vector-field'
    ? {type, width, height, x: value.x, y: value.y}
    : {type, width, height, data: value.data};
}

export function deserializeTypedWorkerResult(envelope) {
  if (!envelope || typeof envelope !== 'object') throw new TypeError('invalid worker result envelope');
  const {type, ...value} = envelope;
  serializeTypedWorkerResult(value, type);
  return value;
}
