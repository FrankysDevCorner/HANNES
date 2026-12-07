/** Align selected rendered rectangles to their collective outer edge. */
export function alignNodeRects(rects, direction) {
  if (!['left','right','top','bottom'].includes(direction)) throw new RangeError('Invalid alignment');
  const valid = rects.filter(r => [r.x,r.y,r.width,r.height].every(Number.isFinite) && r.width > 0 && r.height > 0);
  if (valid.length < 2) return new Map();
  const horizontal = direction === 'left' || direction === 'right';
  const axis = horizontal ? 'x' : 'y';
  const size = horizontal ? 'width' : 'height';
  const far = direction === 'right' || direction === 'bottom';
  const edge = (far ? Math.max : Math.min)(...valid.map(r => r[axis] + (far ? r[size] : 0)));
  return new Map(valid.map(r => [r.id, {x:r.x,y:r.y,[axis]:edge - (far ? r[size] : 0)}]));
}

/** Equal edge-to-edge gaps, preserving the first and last nodes and the other axis. */
export function distributeNodeRects(rects, direction) {
  if (!['horizontal','vertical'].includes(direction)) throw new RangeError('Invalid distribution');
  const axis = direction === 'horizontal' ? 'x' : 'y';
  const size = axis === 'x' ? 'width' : 'height';
  const sorted = rects.filter(r => [r.x,r.y,r.width,r.height].every(Number.isFinite) && r.width > 0 && r.height > 0)
    .sort((a,b) => a[axis] - b[axis] || String(a.id).localeCompare(String(b.id)));
  if (sorted.length < 3) return new Map();
  const first = sorted[0], last = sorted[sorted.length - 1];
  const gap = (last[axis] + last[size] - first[axis] - sorted.reduce((sum,r) => sum + r[size],0)) / (sorted.length - 1);
  if (gap < 0) return new Map();
  let cursor = first[axis];
  return new Map(sorted.map(r => {
    const position = {x:r.x,y:r.y,[axis]:r === last ? last[axis] : cursor};
    cursor += r[size] + gap;
    return [r.id,position];
  }));
}
