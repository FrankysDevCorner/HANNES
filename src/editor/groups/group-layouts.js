// Reconcile cached workspace positions with current group definitions.
// Normalize a *serialized copy* of each group layout: keep relative spacing,
// but place its top-left corner at (0,0) if any coordinate is negative.
export function reconcileGroupLayouts(groups, layouts) {
  const result = {};
  for (const group of groups) {
    const stored = layouts[group.id];
    if (!stored) continue;
    const valid = new Set(group.nodes.map((node) => node.id));
    valid.add("__group_input__");
    valid.add("__group_output__");
    const clean = {};
    for (const [id, position] of Object.entries(stored)) {
      if (valid.has(id) && position && Number.isFinite(position.x) && Number.isFinite(position.y)) {
        clean[id] = { x: position.x, y: position.y, ...(Number.isSafeInteger(position.z) && position.z >= 0 ? { z: position.z } : {}) };
      }
    }
    group.nodes.forEach((node, i) => {
      if (!clean[node.id])
        clean[node.id] = { x: 300 + (i % 3) * 300, y: 100 + Math.floor(i / 3) * 190 };
    });
    const positions = Object.values(clean);
    if (positions.length) {
      const dx = Math.max(0, 100 - Math.min(...positions.map((pos) => pos.x)));
      const dy = Math.max(0, 100 - Math.min(...positions.map((pos) => pos.y)));
      for (const pos of positions) {
        pos.x += dx;
        pos.y += dy;
      }
    }
    result[group.id] = clean;
  }
  return result;
}
