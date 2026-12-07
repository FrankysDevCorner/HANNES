export const FRAME_COLORS = ["#5b92bb", "#c49d5b", "#6ab28c", "#ac78c2", "#c96b6b", "#85919e"];
export function frameBounds(rects) {
  if (!rects.length) return null;
  const x = Math.min(...rects.map((r) => r.x)) - 24,
    y = Math.min(...rects.map((r) => r.y)) - 64;
  return {
    x,
    y,
    width: Math.max(180, Math.max(...rects.map((r) => r.x + r.width)) + 24 - x),
    height: Math.max(100, Math.max(...rects.map((r) => r.y + r.height)) + 24 - y),
  };
}
export function frameContains(frame, r) {
  return (
    r.x >= frame.x &&
    r.y >= frame.y &&
    r.x + r.width <= frame.x + frame.width &&
    r.y + r.height <= frame.y + frame.height
  );
}
export function validFrames(frames) {
  return (
    frames === undefined ||
    (Array.isArray(frames) &&
      frames.length <= 1000 &&
      frames.every(
        (f) =>
          f &&
          (f.kind === undefined || f.kind === "note") &&
          typeof f.title === "string" &&
          f.title.length <= 120 &&
          typeof f.description === "string" &&
          f.description.length <= 1000 &&
          /^#[0-9a-f]{6}$/i.test(f.color) &&
          ["x", "y", "width", "height"].every((k) => Number.isFinite(f[k])) &&
          f.width >= 180 &&
          f.height >= 100,
      ))
  );
}

export function createStickyNote(point) {
  return {
    ...point,
    width: 260,
    height: 160,
    kind: "note",
    title: "Sticky Note",
    description: "",
    color: FRAME_COLORS[1],
  };
}
