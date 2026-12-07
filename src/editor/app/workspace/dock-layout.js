/** Recursive split tree for the workspace. */
export const CORE_PANELS = Object.freeze(["editor", "props", "previews"]);
export const ANALYSIS_PANELS = Object.freeze(["cross-section", "timeline", "compare"]);
export const DOCK_PANELS = Object.freeze([...CORE_PANELS, ...ANALYSIS_PANELS]);
const PANEL_SET = new Set(DOCK_PANELS);
const MIN_RATIO = 0.15;
const MAX_RATIO = 1 - MIN_RATIO;
const MIN_PANEL_PX = 160;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const CORE_TREE = Object.freeze({
  axis: "horizontal", ratio: 0.79,
  first: { panel: "editor" },
  second: { axis: "vertical", ratio: 0.55, first: { panel: "previews" }, second: { panel: "props" } },
});
export function withAnalysisPanels(core) {
  return { axis: "vertical", ratio: 0.63, first: structuredClone(core), second: {
    axis: "horizontal", ratio: 1/3, first: { panel: "cross-section" },
    second: { axis: "horizontal", ratio: 0.5, first: { panel: "timeline" }, second: { panel: "compare" } },
  } };
}
export const DEFAULT_DOCK_TREE = Object.freeze(withAnalysisPanels(CORE_TREE));
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
export function normalizeDockTree(value) {
  const seen = new Set();
  function visit(node, depth = 0) {
    if (!isObject(node) || depth > 8) return null;
    if (typeof node.panel === "string") {
      if (!PANEL_SET.has(node.panel) || seen.has(node.panel)) return null;
      seen.add(node.panel);
      return { panel: node.panel };
    }
    if (node.axis !== "horizontal" && node.axis !== "vertical") return null;
    if (!Number.isFinite(node.ratio) || node.ratio < MIN_RATIO || node.ratio > MAX_RATIO) return null;
    const first = visit(node.first, depth + 1);
    const second = visit(node.second, depth + 1);
    if (!first || !second) return null;
    return { axis: node.axis, ratio: node.ratio, first, second };
  }
  const result = visit(value);
  return result && (seen.size === DOCK_PANELS.length || seen.size === CORE_PANELS.length && CORE_PANELS.every(id => seen.has(id))) ? result : structuredClone(DEFAULT_DOCK_TREE);
}
export function dockPanel(tree, source, target, side) {
  if (!PANEL_SET.has(source) || !PANEL_SET.has(target) || source === target || !["left", "right", "top", "bottom"].includes(side)) return null;
  const valid = normalizeDockTree(tree);
  // Do not silently rearrange an invalid graph.
  if (JSON.stringify(valid) !== JSON.stringify(tree)) return null;
  function remove(node) {
    if (node.panel === source) return null;
    if (node.panel) return node;
    const a = remove(node.first), b = remove(node.second);
    return !a ? b : !b ? a : { ...node, first: a, second: b };
  }
  function insert(node) {
    if (node.panel === target) {
      const before = side === "left" || side === "top";
      return { axis: side === "left" || side === "right" ? "horizontal" : "vertical", ratio: 0.5,
        first: before ? { panel: source } : node, second: before ? node : { panel: source } };
    }
    if (node.panel) return node;
    return { ...node, first: insert(node.first), second: insert(node.second) };
  }
  return normalizeDockTree(insert(remove(valid)));
}

/** Resize a boundary between adjacent leaves without resizing the third leaf.
 * For a same-axis three-panel layout, moving the outer split also updates the
 * inner split so that the far panel retains its previous size.
 * The optional gap accounts for the nested splitter in local layout pixels.
 */
export function resizeAdjacentDockPanels(tree, path, requestedRatio, length, gap = 0) {
  const next = structuredClone(tree);
  let node = next;
  for (const key of path) node = node[key];
  if (node.panel) return next;
  const limit = Math.max(MIN_RATIO, Math.min(0.5, node.ratio, 1-node.ratio, MIN_PANEL_PX / Math.max(length,1)));
  const ratio = clamp(requestedRatio, limit, 1 - limit);
  const min = Math.min(limit, 0.30);
  if (node.first.panel && node.second.panel || !node.first.panel && !node.second.panel) {
    node.ratio = clamp(ratio, min, 1 - min);
    return next;
  }
  const leafFirst = !!node.first.panel;
  const pair = leafFirst ? node.second : node.first;
  if (pair.axis !== node.axis || !pair.first.panel || !pair.second.panel) {
    node.ratio = clamp(ratio, min, 1 - min);
    return next;
  }
  const r = node.ratio;
  const n = pair.ratio;
  const g = Math.min(gap / Math.max(length, 1), 0.05);
  // Constrain the root so the resulting inner split remains valid on reload.
  // Keep the outer leaf opposite the moved boundary at its previous size.
  if (leafFirst) {
    const fixed = (1 - r - g) * (1 - n);
    const lower = Math.max(MIN_RATIO, 1 - g - fixed / MIN_RATIO);
    const upper = Math.min(MAX_RATIO, 1 - g - fixed / MAX_RATIO);
    node.ratio = clamp(clamp(ratio, min, 1 - g - fixed - min), lower, upper);
    pair.ratio = clamp(1 - fixed / (1 - node.ratio - g), MIN_RATIO, MAX_RATIO);
  } else {
    const fixed = (r - g) * n;
    const lower = Math.max(MIN_RATIO, g + fixed / MAX_RATIO);
    const upper = Math.min(MAX_RATIO, g + fixed / MIN_RATIO);
    node.ratio = clamp(clamp(ratio, g + fixed + min, 1 - min), lower, upper);
    pair.ratio = clamp(fixed / (node.ratio - g), MIN_RATIO, MAX_RATIO);
  }
  return next;
}

/** Hide leaves without modifying the stored tree; each surviving split keeps
 * its original path so resizing never destroys the hidden panel's placement. */
export function visibleDockTree(tree, visible, path = []) {
  if (tree.panel) return visible.has(tree.panel) ? { panel: tree.panel } : null;
  const first = visibleDockTree(tree.first, visible, [...path, "first"]);
  const second = visibleDockTree(tree.second, visible, [...path, "second"]);
  return !first ? second : !second ? first : { axis: tree.axis, ratio: tree.ratio, path, first, second };
}

/** Lay out arbitrary recursive splits in local CSS pixels, with exactly one
 * fixed gap per boundary. Panels stay mounted (including the WebGL canvas). */
export function layoutDockRects(tree, rect, gap = 8) {
  const panels = {}, splits = [];
  function visit(node, box) {
    if (!node) return;
    if (node.panel) { panels[node.panel] = box; return; }
    const horizontal = node.axis === "horizontal";
    const length = horizontal ? box.width : box.height;
    const actualGap = Math.min(gap, length);
    const available = Math.max(0, length - actualGap);
    const firstLength = available * node.ratio;
    const secondLength = available - firstLength;
    const first = { ...box }, second = { ...box };
    if (horizontal) { first.width = firstLength; second.x += firstLength + actualGap; second.width = secondLength; }
    else { first.height = firstLength; second.y += firstLength + actualGap; second.height = secondLength; }
    splits.push({ path: node.path, axis: node.axis, ratio: node.ratio, box, available, gap: actualGap,
      position: (horizontal ? box.x : box.y) + firstLength + actualGap / 2 });
    visit(node.first, first); visit(node.second, second);
  }
  visit(tree, rect);
  return { panels, splits };
}
