/** Pure bilinear terrain profile sampler. */
export function sampleCrossSection(map, start, end, count = 256) {
  if (!map || !Number.isInteger(map.width) || !Number.isInteger(map.height) ||
      map.width < 1 || map.height < 1 || map.data?.length !== map.width * map.height ||
      ![...start, ...end].every(Number.isFinite) || !Number.isInteger(count) || count < 2) {
    throw new TypeError('Invalid heightmap or cross-section coordinates');
  }
  const sample = (x, y) => {
    const px = Math.max(0, Math.min(map.width - 1, x * (map.width - 1)));
    const py = Math.max(0, Math.min(map.height - 1, y * (map.height - 1)));
    const x0 = Math.floor(px), y0 = Math.floor(py);
    const x1 = Math.min(map.width - 1, x0 + 1), y1 = Math.min(map.height - 1, y0 + 1);
    const tx = px - x0, ty = py - y0;
    const a = map.data[y0 * map.width + x0], b = map.data[y0 * map.width + x1];
    const c = map.data[y1 * map.width + x0], d = map.data[y1 * map.width + x1];
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  };
  return Array.from({length: count}, (_, i) => {
    const t = i / (count - 1);
    return sample(start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t);
  });
}

