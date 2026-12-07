/** Render vector-field X/Y scalar projections as a compact preview. */
export const VECTOR_MODES = ["Arrows", "Streamlines", "Direction Map", "Magnitude"];
export function vectorColor(vx, vy) {
  const angle = (Math.atan2(vy, vx) + Math.PI) / (2 * Math.PI);
  const magnitude = Math.hypot(vx, vy);
  return `hsl(${Math.round(angle * 360)} 85% ${Math.round(22 + Math.min(1, magnitude) * 43)}%)`;
}
export function vectorAt(xField, yField, x, y) {
  if (!xField || !yField || xField.width !== yField.width || xField.height !== yField.height)
    throw new Error("Mismatched vector preview fields");
  const ix = Math.max(0, Math.min(xField.width - 1, Math.floor(x)));
  const iy = Math.max(0, Math.min(xField.height - 1, Math.floor(y)));
  const i = iy * xField.width + ix;
  return [
    Number.isFinite(xField.data[i]) ? xField.data[i] : 0,
    Number.isFinite(yField.data[i]) ? yField.data[i] : 0,
  ];
}
export function drawVectorPreview(ctx, xField, yField, mode = "Arrows", size = 96) {
  if (!VECTOR_MODES.includes(mode) || mode === "Magnitude")
    throw new Error("Invalid vector visualization mode");
  if (!xField || !yField || xField.width !== yField.width || xField.height !== yField.height)
    throw new Error("Mismatched vector preview fields");
  const w = xField.width,
    h = xField.height;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "#111c29";
  ctx.fillRect(0, 0, size, size);
  const at = (px, py) => vectorAt(xField, yField, (px * w) / size, (py * h) / size);
  if (mode === "Direction Map") {
    const img = ctx.createImageData(size, size);
    for (let py = 0; py < size; py++)
      for (let px = 0; px < size; px++) {
        const [vx, vy] = at(px + 0.5, py + 0.5),
          angle = (Math.atan2(vy, vx) + Math.PI) / (2 * Math.PI);
        const mag = Math.min(1, Math.hypot(vx, vy));
        // HSL to RGB, black for zero-length vectors.
        const hue = angle * 6,
          chrom = mag * 0.85,
          secondary = chrom * (1 - Math.abs((hue % 2) - 1));
        const rgb =
          hue < 1
            ? [chrom, secondary, 0]
            : hue < 2
              ? [secondary, chrom, 0]
              : hue < 3
                ? [0, chrom, secondary]
                : hue < 4
                  ? [0, secondary, chrom]
                  : hue < 5
                    ? [secondary, 0, chrom]
                    : [chrom, 0, secondary];
        const offset = (py * size + px) * 4;
        for (let k = 0; k < 3; k++) img.data[offset + k] = Math.round((0.08 + rgb[k]) * 255);
        img.data[offset + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    return;
  }
  if (mode === "Arrows") {
    const step = 12;
    for (let py = step / 2; py < size; py += step)
      for (let px = step / 2; px < size; px += step) {
        const [vx, vy] = at(px, py),
          mag = Math.hypot(vx, vy);
        if (mag < 1e-8) continue;
        const length = 3 + Math.min(mag, 1) * 6,
          dx = vx / mag,
          dy = vy / mag;
        const ex = px + (dx * length) / 2,
          ey = py + (dy * length) / 2;
        ctx.strokeStyle = vectorColor(vx, vy);
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(px - (dx * length) / 2, py - (dy * length) / 2);
        ctx.lineTo(ex, ey);
        ctx.lineTo(ex - dx * 3 - dy * 2, ey - dy * 3 + dx * 2);
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - dx * 3 + dy * 2, ey - dy * 3 - dx * 2);
        ctx.stroke();
      }
    return;
  }
  // Short deterministic forward/backward traces, normalized so weak fields remain visible.
  for (let sy = 8; sy < size; sy += 16)
    for (let sx = 8; sx < size; sx += 16) {
      const [vx, vy] = at(sx, sy);
      if (Math.hypot(vx, vy) < 1e-8) continue;
      ctx.strokeStyle = vectorColor(vx, vy);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const direction of [-1, 1]) {
        let x = sx,
          y = sy;
        ctx.moveTo(x, y);
        for (let i = 0; i < 24; i++) {
          const [u, v] = at(x, y),
            mag = Math.hypot(u, v);
          if (mag < 1e-8) break;
          x += ((direction * u) / mag) * 1.6;
          y += ((direction * v) / mag) * 1.6;
          if (x < 0 || y < 0 || x >= size || y >= size) break;
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }
}
