// Bilinear sampling in normalized terrain coordinates. Callers supply coordinates in [0, 1].
export function sampleHeight(field, x, y) {
  const { width, height, data } = field;
  const u = x * (width - 1), v = y * (height - 1);
  const i = Math.floor(u), j = Math.floor(v);
  const row = r => {
    const a = data[r * width + i], b = data[r * width + Math.min(i + 1, width - 1)];
    return a + (b - a) * (u - i);
  };
  const top = row(j);
  return top + (row(Math.min(j + 1, height - 1)) - top) * (v - j);
}
