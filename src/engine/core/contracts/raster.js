/** Structural raster checks: constant time, no copies or sample scans. */
export function rasterSize(value, minimum = 2) {
  const {width, height} = value ?? {};
  const count = width * height;
  return Number.isSafeInteger(width) && Number.isSafeInteger(height) &&
    width >= minimum && height >= minimum && Number.isSafeInteger(count) ? count : null;
}

export function numericChannel(value, count) {
  return count !== null && ArrayBuffer.isView(value) && !(value instanceof DataView) &&
    !(value instanceof BigInt64Array) && !(value instanceof BigUint64Array) && value.length === count;
}

export function validRaster(value, channels = 1) {
  const count = rasterSize(value);
  return count !== null && Number.isSafeInteger(count * channels) && numericChannel(value.data, count * channels);
}

export function validVectorField(value) {
  const count = rasterSize(value);
  return numericChannel(value?.x, count) && numericChannel(value?.y, count);
}
