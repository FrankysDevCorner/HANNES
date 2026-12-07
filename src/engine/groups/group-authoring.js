import {worldInputDefinition} from "../core/dynamic-inputs.js";
import {composerDefinition} from "../nodes/compositing/terrain-composer/definition.js";
import { scriptDefinition } from '../script/script-inputs.js';
import { expandGroups } from "./groups.js";
import { getOperation } from "../nodes/registry.js";

/** Collapse a selection into a reusable group with named exposed outputs. */
export function createGroupFromSelection(graph, groups, selectedIds, groupId, instanceId, parentInterface = null) {
  const selected = new Set(selectedIds);
  if (selected.size < 2) throw new Error("Select at least two nodes.");
  if (
    !groupId ||
    !instanceId ||
    groups.some((g) => g.id === groupId) ||
    graph.nodes.some((n) => n.id === instanceId)
  )
    throw new Error("Group or instance ID already exists.");
  const internal = graph.nodes.filter((n) => selected.has(n.id));
  if (
    internal.length !== selected.size ||
    internal.some((n) => ["output", "seamless-terrain-output", "seamless-terrain"].includes(n.type))
  )
    throw new Error("Select existing non-Output nodes only.");
  const internalEdges = [],
    inbound = [],
    outbound = [],
    external = [];
  for (const c of graph.connections) {
    const a = selected.has(c.from.node),
      b = selected.has(c.to.node);
    if (a && b) internalEdges.push(structuredClone(c));
    else if (!a && b) inbound.push(c);
    else if (a && !b) outbound.push(c);
    else external.push(structuredClone(c));
  }

  const sources = new Map();
  for (const c of outbound) {
    const key = JSON.stringify(c.from);
    if (!sources.has(key)) sources.set(key, { ...c.from });
  }
  for (const p of parentInterface?.outputs ?? []) if (selected.has(p.from.node)) sources.set(JSON.stringify(p.from), {...p.from});
  if (!sources.size) {
    for (const node of internal) for (const port of definitionForNode(node, groups).outputs) {
      const from = {node: node.id, output: port.id};
      if (!internalEdges.some(c => c.from.node === node.id && c.from.output === port.id)) sources.set(JSON.stringify(from), from);
    }
    if (!sources.size) throw new Error("Select nodes with at least one available output.");
  }
  const inputKeys = new Map(),
    inputs = [];
  for (const c of [...inbound, ...(parentInterface?.inputs ?? []).filter(p => selected.has(p.to.node))]) {
    const key = JSON.stringify(c.to);
    if (!inputKeys.has(key)) {
      const id = `input-${inputs.length + 1}`;
      inputKeys.set(key, id);
      inputs.push({ id, to: { ...c.to } });
    }
  }
  const outputIds = new Map();
  let index = 0;
  for (const [key] of sources) outputIds.set(key, index++ === 0 ? "heightmap" : `output-${index}`);
  const template = {
    id: groupId,
    nodes: structuredClone(internal),
    connections: internalEdges,
    inputs,
    outputs: [...sources].map(([key, from]) => {
      const source = internal.find((node) => node.id === from.node);
      const label =
        source?.title?.trim() ||
        (source?.type === "group" ? `Group: ${source.groupId}` : getOperation(source.type).label);
      return { id: outputIds.get(key), label, from };
    }),
  };
  const instance = { id: instanceId, type: "group", groupId, parameters: {} };
  const connections = [
    ...external,
    ...inbound.map((c) => ({
      from: { ...c.from },
      to: { node: instanceId, input: inputKeys.get(JSON.stringify(c.to)) },
    })),
    ...outbound.map((c) => ({
      from: { node: instanceId, output: outputIds.get(JSON.stringify(c.from)) },
      to: { ...c.to },
    })),
  ];
  const updated = {
    nodes: [...graph.nodes.filter((n) => !selected.has(n.id)), instance],
    connections,
  };
  expandGroups(updated, [...groups, template]);
  const interfaceUpdates = parentInterface ? {
    inputs: parentInterface.inputs.map(p => selected.has(p.to.node) ? {...p, to:{node:instanceId,input:inputKeys.get(JSON.stringify(p.to))}} : p),
    outputs: parentInterface.outputs.map(p => selected.has(p.from.node) ? {...p, from:{node:instanceId,output:outputIds.get(JSON.stringify(p.from))}} : p),
  } : null;
  return { interfaceUpdates, graph: updated, groups: [...groups, template], template, instance };
}
/** Resolve exposed port types from their actual internal endpoints.
 * Legacy templates intentionally need no stored `type` field.
 */
export function definitionForNode(node, groups, visited = new Set()) {
  if (node.type !== "group") return worldInputDefinition(node, composerDefinition(node, scriptDefinition(node, getOperation(node.type))));
  const group = groups.find((g) => g.id === node.groupId);
  if (!group) throw new Error(`Unknown group ${node.groupId}`);
  if (visited.has(group.id)) throw new Error(`Recursive group type reference ${group.id}`);
  const path = new Set(visited);
  path.add(group.id);
  const resolve = (port, side) => {
    const ref = side === "input" ? port.to : port.from;
    const inner = group.nodes.find((n) => n.id === ref?.node);
    if (!inner) throw new Error(`Unknown internal node for group port ${group.id}.${port.id}`);
    const definition = definitionForNode(inner, groups, path);
    const internalPort = (side === "input" ? definition.inputs : definition.outputs)
      .find((p) => p.id === ref[side]);
    if (!internalPort) throw new Error(`Unknown internal ${side} for group port ${group.id}.${port.id}`);
    return { id: port.id, label: port.label ?? port.id, type: internalPort.type };
  };
  return {
    type: "group",
    label: `Group: ${group.id}`,
    parameters: (group.parameters ?? []).map((p) => ({ ...p })),
    inputs: group.inputs.map((p) => resolve(p, "input")),
    outputs: group.outputs.map((p) => resolve(p, "output")),
  };
}
