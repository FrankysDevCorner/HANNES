/** Non-destructive terrain sculpting; strokes use normalized coordinates and radius. */
export function sculptHeightmap(heightmap, { strokes = [], clamp = true, tileSpace = null } = {}) {
  if (
    !heightmap ||
    !(heightmap.data instanceof Float32Array) ||
    !Number.isInteger(heightmap.width) ||
    !Number.isInteger(heightmap.height) ||
    heightmap.data.length !== heightmap.width * heightmap.height
  ) {
    throw new TypeError("Sculpt requires a valid heightmap");
  }
  if (!Array.isArray(strokes) || strokes.length > 20000)
    throw new RangeError("Invalid sculpt strokes");
  const { width, height } = heightmap;
  const data = new Float32Array(heightmap.data);
  const spherical = heightmap.metadata?.spherical === true && !tileSpace;
  for (const stroke of strokes) {
    const { x, y, radius, strength, mode = "raise" } = stroke ?? {};
    if (
      ![x, y, radius, strength].every(Number.isFinite) ||
      radius <= 0 ||
      radius > 2 ||
      Math.abs(strength) > 10 ||
      !["raise", "lower", "flatten", "smooth"].includes(mode)
    ) {
      throw new RangeError("Invalid sculpt stroke");
    }
    const g = tileSpace?.gridSize ?? 1;
    const cx = (x * g - (tileSpace?.x ?? 0)) * (width - 1),
      cy = (y * g - (tileSpace?.y ?? 0)) * (height - 1);
    const rx = radius * (tileSpace ? g * (width - 1) + 1 : width),
      ry = radius * (tileSpace ? g * (height - 1) + 1 : height);
    if (spherical) {
      // Great-circle brush: equal angular distance on the sphere, including seam and poles.
      const centerLat = (y - 0.5) * Math.PI;
      const centerLon = x * 2 * Math.PI;
      const centerX = -Math.cos(centerLat) * Math.sin(centerLon);
      const centerY = -Math.sin(centerLat);
      const centerZ = Math.cos(centerLat) * Math.cos(centerLon);
      const angularRadius = Math.min(Math.PI, radius * Math.PI);
      const cosRadius = Math.cos(angularRadius);
      const centerIndex = Math.round(y * (height - 1)) * width + Math.round(x * (width - 1));
      const target = Number.isFinite(stroke.target) ? stroke.target : data[centerIndex];
      const snapshot = mode === "smooth" ? new Float32Array(data) : null;
      for (let py = 0; py < height; py++) {
        const lat = (py / (height - 1) - 0.5) * Math.PI;
        const sinLat = Math.sin(lat), cosLat = Math.cos(lat);
        for (let px = 0; px < width; px++) {
          const lon = px / (width - 1) * 2 * Math.PI;
          const dot = Math.max(-1, Math.min(1, -centerX * cosLat * Math.sin(lon) - centerY * sinLat + centerZ * cosLat * Math.cos(lon)));
          if (dot <= cosRadius) continue;
          const dist = Math.acos(dot) / angularRadius;
          const weight = (1 - dist) * (1 - dist) * (3 - 2 * (1 - dist));
          const i = py * width + px;
          const amount = Math.abs(strength) * weight;
          let next = data[i];
          if (mode === "raise") next += amount;
          else if (mode === "lower") next -= amount;
          else if (mode === "flatten") next += (target - next) * Math.min(1, amount);
          else {
            let sum = 0, count = 0;
            for (let dy = -1; dy <= 1; dy++)
              for (let dx = -1; dx <= 1; dx++) {
                const nx = ((px + dx) % (width - 1) + (width - 1)) % (width - 1);
                const ny = Math.max(0, Math.min(height - 1, py + dy));
                sum += snapshot[ny * width + nx];
                count++;
              }
            next += (sum / count - next) * Math.min(1, amount);
          }
          data[i] = clamp ? Math.max(0, Math.min(1, next)) : next;
        }
      }
      continue;
    }
    const x0 = Math.max(0, Math.floor(cx - rx)),
      x1 = Math.min(width - 1, Math.ceil(cx + rx));
    const y0 = Math.max(0, Math.floor(cy - ry)),
      y1 = Math.min(height - 1, Math.ceil(cy + ry));
    const centerIndex =
      Math.max(0, Math.min(height - 1, Math.round(cy))) * width +
      Math.max(0, Math.min(width - 1, Math.round(cx)));
    const target = Number.isFinite(stroke.target) ? stroke.target : data[centerIndex];
    const snapshot = mode === "smooth" ? new Float32Array(data) : null;
    for (let py = y0; py <= y1; py++)
      for (let px = x0; px <= x1; px++) {
        const dist = Math.hypot((px - cx) / rx, (py - cy) / ry);
        if (dist >= 1) continue;
        const weight = (1 - dist) * (1 - dist) * (3 - 2 * (1 - dist));
        const i = py * width + px,
          amount = Math.abs(strength) * weight;
        let next = data[i];
        if (mode === "raise") next += amount;
        else if (mode === "lower") next -= amount;
        else if (mode === "flatten") next += (target - next) * Math.min(1, amount);
        else {
          let sum = 0,
            count = 0;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const nx = Math.max(0, Math.min(width - 1, px + dx)),
                ny = Math.max(0, Math.min(height - 1, py + dy));
              sum += snapshot[ny * width + nx];
              count++;
            }
          next += (sum / count - next) * Math.min(1, amount);
        }
        data[i] = clamp ? Math.max(0, Math.min(1, next)) : next;
      }
  }
  return {
    ...heightmap,
    data,
    metadata: { ...heightmap.metadata, sculpt: { strokes: strokes.length, clamp } },
  };
}
