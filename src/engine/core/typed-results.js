// @ts-check
import { validRaster, validVectorField } from './contracts/raster.js';
import { validMaterial } from './contracts/material.js';

const validators = new Map([
  ['heightmap', validRaster],
  ['vector-field', validVectorField],
  ['material', validMaterial],
  ['mask', validRaster],
  ['scalar-field', validRaster],
  ['color-map', value => validRaster(value, 4)],
]);

/** Runtime checks at typed boundaries. Missing optional/bypassed channels are allowed. */
export function validateTypedResult(type, value, context = 'result') {
  const validate = validators.get(type);
  if (!validate) throw new TypeError(`${context}: unsupported result type ${type}`);
  if (value != null && !validate(value)) throw new TypeError(`${context}: invalid ${type}`);
}
