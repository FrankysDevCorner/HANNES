export const MIN_ZOOM = 0.3;
export const MAX_ZOOM = 2.5;
export function clampZoom(value) {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value));
}
export function screenToWorld(point, view) {
  return { x: (point.x - view.x) / view.zoom, y: (point.y - view.y) / view.zoom };
}
export function worldToScreen(point, view) {
  return { x: point.x * view.zoom + view.x, y: point.y * view.zoom + view.y };
}
export function zoomAround(view, nextZoom, anchor) {
  const zoom = clampZoom(nextZoom);
  const world = screenToWorld(anchor, view);
  return { zoom, x: anchor.x - world.x * zoom, y: anchor.y - world.y * zoom };
}
export function fitBounds(bounds, viewport, padding = 65, maxFitZoom = MAX_ZOOM) {
  const width = Math.max(1, bounds.maxX - bounds.minX);
  const height = Math.max(1, bounds.maxY - bounds.minY);
  const zoom = clampZoom(
    Math.min(
      maxFitZoom,
      (viewport.width - 2 * padding) / width,
      (viewport.height - 2 * padding) / height,
    ),
  );
  return {
    zoom,
    x: (viewport.width - width * zoom) / 2 - bounds.minX * zoom,
    y: (viewport.height - height * zoom) / 2 - bounds.minY * zoom,
  };
}
