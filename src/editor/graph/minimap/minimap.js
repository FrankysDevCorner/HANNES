// Fit both content and the current viewport, preserving graph aspect ratio.
export function minimapLayout(rects, viewport, stage, size, padding = 8) {
  const view = {
    x: -viewport.x / viewport.zoom,
    y: -viewport.y / viewport.zoom,
    width: stage.width / viewport.zoom,
    height: stage.height / viewport.zoom,
  };
  const all = [...rects, view];
  const x = Math.min(...all.map((r) => r.x)),
    y = Math.min(...all.map((r) => r.y));
  const w = Math.max(1, ...all.map((r) => r.x + r.width - x)),
    h = Math.max(1, ...all.map((r) => r.y + r.height - y));
  const scale = Math.min(
    Math.max(1, size.width - 2 * padding) / w,
    Math.max(1, size.height - 2 * padding) / h,
  );
  const ox = (size.width - w * scale) / 2 - x * scale,
    oy = (size.height - h * scale) / 2 - y * scale;
  return { scale, ox, oy, view };
}
export function minimapNavigate(layout, point, viewport, stage) {
  return {
    ...viewport,
    x: stage.width / 2 - ((point.x - layout.ox) / layout.scale) * viewport.zoom,
    y: stage.height / 2 - ((point.y - layout.oy) / layout.scale) * viewport.zoom,
  };
}
