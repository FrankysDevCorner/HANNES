/** Find a visible, lightly staggered insertion point for palette-created nodes. */
export function paletteInsertion(base, occupied, bounds) {
  const width = 230, height = 110, step = 30;
  const maxX = Math.max(0, bounds.width - width);
  const maxY = Math.max(0, bounds.height - height);
  const clamp = (value, max) => Math.max(0, Math.min(max, value));
  const fits = (p) => occupied.every((other) =>
    p.x + width <= other.x || other.x + width <= p.x ||
    p.y + height <= other.y || other.y + height <= p.y
  );
  const origin = { x: clamp(base.x, maxX), y: clamp(base.y, maxY) };
  if (fits(origin)) return origin;
  // Start with a small diagonal offset, then look across the visible viewport.
  const candidates = [];
  for (let i = 1; i <= 12; i++)
    candidates.push({ x: clamp(origin.x + step * i, maxX), y: clamp(origin.y + step * i, maxY) });
  for (let y = 0; y <= maxY; y += step)
    for (let x = 0; x <= maxX; x += step)
      candidates.push({ x, y });
  for (const p of candidates) if (fits(p)) return p;
  // No completely free rectangle: still make the new node visible by offsetting it.
  return candidates.find((p) => p.x !== origin.x || p.y !== origin.y) ?? origin;
}
