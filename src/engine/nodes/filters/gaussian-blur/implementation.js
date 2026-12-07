/** Separable Gaussian smoothing of a scalar heightmap. Never mutates the input. */
export function gaussianBlurHeightmap(field, { radius = 3, strength = 1 } = {}) {
  if (!field || !Number.isInteger(field.width) || !Number.isInteger(field.height) ||
      field.width < 1 || field.height < 1 || !(field.data instanceof Float32Array) ||
      field.data.length !== field.width * field.height) {
    throw new TypeError('gaussian blur requires a valid heightmap');
  }
  if (!Number.isInteger(radius) || radius < 0 || radius > 20)
    throw new RangeError('radius must be an integer from 0 to 20');
  if (!Number.isFinite(strength) || strength < 0 || strength > 1)
    throw new RangeError('strength must be between 0 and 1');
  const { width, height } = field;
  const source = field.data;
  const active = radius > 0 && strength > 0;
  const data = active ? new Float32Array(source.length) : new Float32Array(source);
  if (active) {
    const sigma = Math.max(0.5, radius / 2);
    const kernel = new Float64Array(radius * 2 + 1);
    let total = 0;
    for (let i = -radius; i <= radius; i++) {
      kernel[i + radius] = Math.exp(-(i * i) / (2 * sigma * sigma));
      total += kernel[i + radius];
    }
    for (let i = 0; i < kernel.length; i++) kernel[i] /= total;
    const temp = new Float32Array(source.length);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const xx = Math.max(0, Math.min(width - 1, x + k));
        sum += source[y * width + xx] * kernel[k + radius];
      }
      temp[y * width + x] = sum;
    }
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const yy = Math.max(0, Math.min(height - 1, y + k));
        sum += temp[yy * width + x] * kernel[k + radius];
      }
      const i = y * width + x;
      data[i] = source[i] + (sum - source[i]) * strength;
    }
  }
  return { width, height, data,
    metadata: { ...field.metadata, operation: 'gaussian-blur', radius, strength } };
}
