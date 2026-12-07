import { makeLibraryEntry, validateLibraryEntry } from "./library.js";
import { getOperation } from "../../engine/nodes/registry.js";

/** Capture a detached, editable snapshot of the current graph. */
export function makeGraphTemplate(
  current,
  groups,
  { name, description = "", defaultInsertionMode = "nodes", layout } = {},
) {
  if (!["nodes", "group"].includes(defaultInsertionMode))
    throw new Error("Invalid insertion mode.");
  if (!current?.nodes?.length) throw new Error("The current graph is empty.");
  const nodes = structuredClone(current.nodes);
  const connections = structuredClone(current.connections);
  const ids = new Set(nodes.map((n) => n.id));
  const incoming = new Map();
  for (const c of connections) {
    if (ids.has(c.to.node)) incoming.set(`${c.to.node}:${c.to.input}`, c.from);
  }
  // An Output node is a graph endpoint, not a useful template operation.
  const outputs = nodes.filter((n) => ["output", "seamless-terrain-output"].includes(n.type));
  const candidates = [];
  for (const node of outputs) {
    const source = incoming.get(`${node.id}:heightmap`);
    if (source && ids.has(source.node)) candidates.push(source);
  }
  const actual = nodes.filter((n) => !["output", "seamless-terrain-output"].includes(n.type));
  if (!actual.length) throw new Error("The graph has no reusable nodes.");
  const activeIds = new Set(actual.map((n) => n.id));
  const keptConnections = connections.filter(
    (c) => activeIds.has(c.from.node) && activeIds.has(c.to.node),
  );
  const used = new Set(keptConnections.map((c) => c.from.node));
  for (const node of actual) {
    if (used.has(node.id)) continue;
    const ports =
      node.type === "group"
        ? groups.find((g) => g.id === node.groupId)?.outputs
        : getOperation(node.type).outputs;
    const port = ports?.find((p) => p.id === "heightmap") ?? ports?.[0];
    if (port) candidates.push({ node: node.id, output: port.id });
  }
  const distinct = [
    ...new Map(
      candidates.filter((p) => activeIds.has(p.node)).map((p) => [`${p.node}:${p.output}`, p]),
    ).values(),
  ];
  if (!distinct.length) throw new Error("No output port is available to publish.");
  const rootId = `template-${`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;
  const root = {
    id: rootId,
    name: String(name ?? "").trim(),
    nodes: actual,
    connections: keptConnections,
    inputs: [],
    outputs: distinct.map((from, i) => ({
      id: i === 0 ? "heightmap" : `output-${i + 1}`,
      label: i === 0 ? "Heightmap" : `Output ${i + 1}`,
      from,
    })),
  };
  if (current.frames) root.frames = structuredClone(current.frames);
  if (layout)
    root.editorLayout = Object.fromEntries(
      actual.filter((n) => layout[n.id]).map((n) => [n.id, structuredClone(layout[n.id])]),
    );
  const entry = makeLibraryEntry(rootId, [...groups, root], { name, description });
  entry.defaultInsertionMode = defaultInsertionMode;
  validateLibraryEntry(entry);
  return entry;
}
