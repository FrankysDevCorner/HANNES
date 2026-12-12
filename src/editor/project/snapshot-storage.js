// Each slot has a fixed type. A number in a snapshot points to the same slot
// in an earlier state (0 = active project). Only literal values are indexed.
// This keeps asset IDs visible in at least one graph for portable ZIP export.
function mapSlots(project, visit) {
  if (!project || typeof project !== "object") throw Error("Invalid snapshot project");
  const copy = { ...project };
  for (const key of ["layout", "previews", "viewport", "settings", "groups", "groupLayouts", "seamless"]) {
    if (Object.hasOwn(project, key)) copy[key] = visit(key, project[key]);
  }
  const graph = project.graph;
  if (!Array.isArray(graph?.nodes) || graph.nodes.length > 1000)
    throw Error("Invalid project: malformed snapshot graph");
  copy.graph = {
    ...graph,
    nodes: graph.nodes.map((node, i) => visit("node:" + i, node)),
    connections: visit("connections", graph.connections),
  };
  if (Object.hasOwn(graph, "frames")) copy.graph.frames = visit("frames", graph.frames);
  if (project.assets && typeof project.assets === "object" && !Array.isArray(project.assets)) {
    copy.assets = Object.fromEntries(Object.entries(project.assets).map(
      ([id, value]) => [id, visit("asset:" + id, value)],
    ));
  }
  return copy;
}

export function transformSnapshots(active, items, reading) {
  const slots = new Map();
  function transform(project, index, thumbnail) {
    function visit(key, value) {
      if (!slots.has(key)) slots.set(key, new Map());
      const table = slots.get(key);
      if (typeof value === "number") {
        if (!reading || !Number.isSafeInteger(value) || value >= index || !table.has(value))
          throw Error("Invalid project: broken snapshot reference");
        const original = table.get(value);
        return typeof original === "string" ? original : structuredClone(original);
      }
      if (reading) {
        table.set(index, value);
      } else {
        // Images and thumbnails are immutable strings. Avoid re-encoding their base64 data.
        const signature = typeof value === "string" ? value : JSON.stringify(value);
        if (table.has(signature)) return table.get(signature);
        table.set(signature, index);
      }
      return value;
    }
    return {
      project: mapSlots(project, visit),
      thumbnail: thumbnail == null ? thumbnail : visit("thumbnail", thumbnail),
    };
  }
  transform(active, 0);
  return items.map((item, i) => ({
    ...item,
    ...transform(item?.project, i + 1, item?.thumbnail),
  }));
}
