/** Editing a group interface without changing its internal graph topology. */
import { definitionForNode } from "./group-authoring.js";

export function exposePort(group, groups, nodeId, portId, side) {
  if (!["input", "output"].includes(side)) throw new Error("Unknown port direction.");
  const node = group.nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error("Unknown internal node.");
  const definition = definitionForNode(node, groups);
  if (!(side === "input" ? definition.inputs : definition.outputs).some((p) => p.id === portId))
    throw new Error("Unknown internal port.");
  const field = side === "input" ? "inputs" : "outputs";
  const ref = side === "input" ? "to" : "from";
  const key = side;
  const target = { node: nodeId, [key]: portId };
  const existing = group[field].find((p) => p[ref].node === nodeId && p[ref][key] === portId);
  if (existing) return existing;
  let i = 1;
  const prefix = side === "input" ? "input" : "output";
  while (group[field].some((p) => p.id === `${prefix}-${i}`)) i++;
  const label = node.title?.trim() || definition.label || node.type;
  const port = { id: `${prefix}-${i}`, [ref]: target, label };
  group[field].push(port);
  return port;
}

export function unexposePort(graph, groups, groupId, side, portId) {
  const group = groups.find((g) => g.id === groupId);
  if (!group) throw new Error("Unknown group.");
  const field = side === "input" ? "inputs" : side === "output" ? "outputs" : null;
  if (!field) throw new Error("Unknown direction.");
  const index = group[field].findIndex((p) => p.id === portId);
  if (index < 0) throw new Error("Unknown exposed port.");
  if (field === "outputs" && group.outputs.length === 1)
    throw new Error("A group needs at least one output.");
  const uses = [graph, ...groups].flatMap((g) =>
    g.connections.filter((c) => {
      const node = g.nodes.find((n) => n.id === (side === "input" ? c.to.node : c.from.node));
      return (
        node?.type === "group" &&
        node.groupId === groupId &&
        (side === "input" ? c.to.input : c.from.output) === portId
      );
    }),
  );
  if (uses.length) throw new Error("Disconnect external wires before hiding this port.");
  group[field].splice(index, 1);
}

export function renamePort(graph, groups, groupId, side, portId, newName) {
  const group = groups.find((g) => g.id === groupId);
  if (!group) throw new Error("Unknown group.");
  const field = side === "input" ? "inputs" : side === "output" ? "outputs" : null;
  if (!field) throw new Error("Unknown direction.");
  const port = group[field].find((p) => p.id === portId);
  if (!port) throw new Error("Unknown exposed port.");
  const label = String(newName).trim();
  if (!label || label.length > 60) throw new Error("Name must contain 1–60 characters.");
  port.label = label;
  return port;
}

/** Retarget a published socket without silently changing connected instances' types. */
export function retargetPort(graph, groups, groupId, side, portId, nodeId, internalPortId) {
  if (side !== "input" && side !== "output") throw new Error("Unknown direction.");
  const group = groups.find((g) => g.id === groupId);
  if (!group) throw new Error("Unknown group.");
  const field = side === "input" ? "inputs" : "outputs";
  const ref = side === "input" ? "to" : "from";
  const port = group[field].find((p) => p.id === portId);
  if (!port) throw new Error("Unknown exposed port.");
  const node = group.nodes.find((n) => n.id === nodeId);
  if (!node) throw new Error("Unknown internal node.");
  const available = definitionForNode(node, groups)[field].find((p) => p.id === internalPortId);
  if (!available) throw new Error("Unknown internal port.");
  const current = definitionForNode({ type: "group", groupId }, groups)[field].find((p) => p.id === portId);
  const used = [graph, ...groups].some((g) => {
    const ids = new Set(g.nodes.filter((n) => n.type === "group" && n.groupId === groupId).map((n) => n.id));
    return g.connections.some((c) => side === "input"
      ? ids.has(c.to.node) && c.to.input === portId
      : ids.has(c.from.node) && c.from.output === portId);
  });
  if (used && current.type !== available.type)
    throw new Error("Disconnect external wires before changing this port's data type.");
  if (side === "input") {
    if (group.connections.some((c) => c.to.node === nodeId && c.to.input === internalPortId))
      throw new Error("That internal input already has a connection.");
    if (group.inputs.some((p) => p !== port && p.to.node === nodeId && p.to.input === internalPortId))
      throw new Error("That internal input is already exposed.");
  }
  port[ref] = { node: nodeId, [side]: internalPortId };
  return port;
}
