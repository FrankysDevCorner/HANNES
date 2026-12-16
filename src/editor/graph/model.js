import { isNodeAllowed } from "./node-scope.js";
import { authoringParameters } from "../project/terrain-resolution.js";
import { duplicateIndependentNodes } from "../groups/group-instances.js";
import {eligibleWorldSources} from "../properties/world/world-brushes.js";
import {appendDynamicInput,reconcileWorldInputs} from "../../engine/core/dynamic-inputs.js";
import { canReuseMain } from "./isolated-edit.js";
import { removeParameterTargets } from "../../engine/groups/parameter-links.js";
/** Graph model operations: create, connect, delete and duplicate nodes. */
import { exposePort, unexposePort } from "../../engine/groups/group-ports.js";
import { expandGroups } from "../../engine/groups/groups.js";
import {
  $,
  defs,
  positions,
  groupLayouts, groupPreviews, groupViewports, boundaryPositions,
  previews,
  selection,
  editorState,
} from "../app/state.js";
import { evaluate, runGraph } from "../evaluation/evaluate.js";
import { isBoundaryId, nodeDefinition } from "./node-metadata.js";
import { setMessage } from "../app/status-message.js";
export { isBoundaryId, nodeDefinition } from "./node-metadata.js";
export { setMessage } from "../app/status-message.js";
import { boundaryDefinition, commitGroupEdit, validateGroupEditGraph } from "../groups/boundary.js";
import {
  addInternalNode,
  groupById,
  updateGroupButton,
  visibleGraph,
} from "../groups/group-navigation.js";
import { captureHistory, commitHistory } from "../project/history-controller.js";
import { render } from "./node-view.js";
import { select, showProperties } from "./selection.js";

export const uid = () => `node-${++editorState.counter}`;

export const portKey = (id, port) => `${id}:${port}`;

export function nodeAt(id) {
  return visibleGraph().nodes.find((n) => n.id === id);
}

export function defAt(id) {
  return isBoundaryId(id) && editorState.activeGroupId
    ? boundaryDefinition(id)
    : nodeDefinition(nodeAt(id));
}

export function defaultParameters(type) {
  return authoringParameters(type);
}

export function createNode(type, x, y) {
  if (!isNodeAllowed(type, editorState.activeGroupId)) {
    setMessage(`${defs.get(type)?.label ?? type} is only available in the root graph.`, true);
    return;
  }
  if (editorState.activeGroupId) return addInternalNode(type, x, y);
  const before = captureHistory();
  const id = uid();
  visibleGraph().nodes.push({ id, type, parameters: {...defaultParameters(type), ...(type === 'world' ? {worldInputs:[]} : {})} });
  positions.set(id, { x, y });
  render();
  select(id);
  document.dispatchEvent(new CustomEvent("hannes:node-created", { detail: { type } }));
  document.dispatchEvent(new CustomEvent("hannes:mascot-action", { detail: { action: "node", nodeId: id } }));
  evaluate({ reuseMain: canReuseMain(editorState.graph, [id], editorState.groups) });
  commitHistory(before);
  return id;
}

export function connect(fromId, fromPort, toId, toPort) {
  const before = captureHistory();
  if (fromId === toId) {
    setMessage("Self-connections are not allowed.", true);
    return;
  }
  const source = defAt(fromId)?.outputs.find((p) => p.id === fromPort);
  const target = defAt(toId)?.inputs.find((p) => p.id === toPort);
  if (!source || !target || source.type !== target.type) {
    setMessage("Incompatible ports.", true);
    return;
  }
  const working = visibleGraph();
  const old = working.connections;
  const world = nodeAt(toId);
  const oldSlots = world?.parameters?.worldInputs;
  if (world?.type === "world" && Array.isArray(oldSlots) && !eligibleWorldSources(working,toId,editorState.groups,nodeDefinition).some(c=>c.from.node===fromId && c.from.output===fromPort)) {
    setMessage("World requires a compatible terrain source without World dependencies.",true);
    return;
  }
  if (target.dynamicPlaceholder) {
    const next = appendDynamicInput(oldSlots);
    world.parameters.worldInputs = next.ids;
    toPort = next.id;
  }
  working.connections = old.filter((c) => !(c.to.node === toId && c.to.input === toPort));
  working.connections.push({
    from: { node: fromId, output: fromPort },
    to: { node: toId, input: toPort },
  });
  try {
    if (editorState.activeGroupId)
      validateGroupEditGraph(expandGroups(editorState.graph, editorState.groups));
    else runGraph(editorState.graph);
  } catch (e) {
    if (editorState.activeGroupId || /cycle detected/.test(e.message)) {
      working.connections = old;
      if (target.dynamicPlaceholder) world.parameters.worldInputs = oldSlots;
      setMessage(`Connection rejected: ${e.message}`, true);
      render();
      return;
    }
  }
  reconcileWorldInputs(working, {...working, connections: old});
  editorState.pending = null;
  render();
  if (editorState.selected === toId) showProperties(toId);
  evaluate();
  commitHistory(before);
  return true;
}

export function exposedPort(nodeId, portId, side) {
  if (!editorState.activeGroupId) return null;
  const group = groupById(editorState.activeGroupId);
  const field = side === "input" ? "inputs" : "outputs",
    ref = side === "input" ? "to" : "from";
  return group[field].find((p) => p[ref].node === nodeId && p[ref][side] === portId) ?? null;
}

export function toggleExposedPort(nodeId, portId, side) {
  if (!editorState.activeGroupId) return;
  const group = groupById(editorState.activeGroupId);
  if (side === "input" && nodeAt(nodeId)?.type === "world" && Array.isArray(nodeAt(nodeId).parameters?.worldInputs)) return setMessage("Wired World inputs cannot be exposed yet.",true);
  const existing = exposedPort(nodeId, portId, side);
  let error = null;
  const ok = commitGroupEdit(() => {
    if (existing)
      unexposePort(
        editorState.graph,
        editorState.groups,
        editorState.activeGroupId,
        side,
        existing.id,
      );
    else exposePort(group, editorState.groups, nodeId, portId, side);
  });
  if (ok === false) return;
  editorState.pending = null;
  render();
  evaluate();
  setMessage(
    existing
      ? `Hidden ${existing.label ?? existing.id}.`
      : `Exposed ${nodeId}.${portId} as group ${side}.`,
  );
}

// Node maintenance actions live in the node context menu, not inline Properties.
export function deleteNodesByIds(ids) {
  const working = visibleGraph();
  const removed = new Set(ids.filter((id) => working.nodes.some((n) => n.id === id)));
  if (!removed.size) return;
  const before = captureHistory();
  const reuseMain = canReuseMain(editorState.graph, [...removed], editorState.groups, editorState.activeGroupId);
  if (editorState.activeGroupId) {
    const g = groupById(editorState.activeGroupId);
    const removedInputs = g.inputs.filter((p) => removed.has(p.to.node)).map((p) => p.id);
    const removedOutputs = g.outputs.filter((p) => removed.has(p.from.node)).map((p) => p.id);
    if (g.outputs.length === removedOutputs.length) {
      setMessage("Keep at least one published output before deleting these nodes.", true);
      return;
    }
    const beforeGraph = structuredClone(editorState.graph),
      beforeGroups = structuredClone(editorState.groups);
    try {
      g.nodes = g.nodes.filter((n) => !removed.has(n.id));
      g.connections = g.connections.filter(
        (c) => !removed.has(c.from.node) && !removed.has(c.to.node),
      );
      g.inputs = g.inputs.filter((p) => !removed.has(p.to.node));
      g.outputs = g.outputs.filter((p) => !removed.has(p.from.node));
      removeParameterTargets(g, t => removed.has(t.node));
      for (const scope of [editorState.graph, ...editorState.groups]) {
        for (const instance of scope.nodes.filter(
          (n) => n.type === "group" && n.groupId === g.id,
        )) {
          scope.connections = scope.connections.filter(
            (c) =>
              !(c.to.node === instance.id && removedInputs.includes(c.to.input)) &&
              !(c.from.node === instance.id && removedOutputs.includes(c.from.output)),
          );
          for (const key of Object.keys(instance.parameters ?? {}))
            if (!(g.parameters ?? []).some((p) => p.id === key)) delete instance.parameters[key];
        }
      }
      for (const scope of [editorState.graph, ...editorState.groups]) reconcileWorldInputs(scope, scope === editorState.graph ? beforeGraph : beforeGroups.find(g => g.id === scope.id) ?? scope);
      expandGroups(editorState.graph, editorState.groups);
      commitHistory(before);
    } catch (error) {
      editorState.graph = beforeGraph;
      editorState.groups = beforeGroups;
      setMessage(`Cannot delete nodes: ${error.message}`, true);
      return;
    }
  } else {
    working.nodes = working.nodes.filter((n) => !removed.has(n.id));
    working.connections = working.connections.filter(
      (c) => !removed.has(c.from.node) && !removed.has(c.to.node),
    );
    reconcileWorldInputs(working, before.graph);
    commitHistory(before);
  }
  for (const id of removed) {
    positions.delete(id);
    previews.delete(id);
    selection.delete(id);
  }
  editorState.selected = null;
  editorState.pending = null;
  render();
  select(null);
  evaluate({ reuseMain });
  setMessage(`Deleted ${removed.size} node${removed.size === 1 ? "" : "s"}.`);
}

export function deleteNodeById(id) {
  deleteNodesByIds(selection.has(id) ? [...selection] : [id]);
}

export function duplicateNodesByIds(ids) {
  const working = visibleGraph();
  const originals = ids.map((id) => working.nodes.find((n) => n.id === id)).filter(Boolean);
  return insertIndependentCopies(originals, working.connections, originals.map(node => positions.get(node.id) ?? { x: 80, y: 80 }), 40, "Duplicated");
}

/** Shared insertion transaction for Duplicate and Paste. */
export function insertIndependentCopies(originals, sourceConnections, sourcePositions, offset, verb) {
  if (!originals.length) return false;
  const working = visibleGraph();
  const oldCounter = editorState.counter;
  let result;
  try { result = duplicateIndependentNodes(originals, editorState.groups, uid); }
  catch (error) { editorState.counter = oldCounter; setMessage(`Cannot ${verb === "Pasted" ? "paste" : "duplicate"}: ${error.message}`, true); return false; }
  const { copies, definitions, mappings } = result;
  const newCounter = editorState.counter;
  editorState.counter = oldCounter;
  const oldToNew = new Map(originals.map((node, i) => [node.id, copies[i].id]));
  const workspaceMaps = [groupLayouts, groupPreviews, groupViewports, boundaryPositions];
  const connections = sourceConnections
    .filter((c) => oldToNew.has(c.from.node) && oldToNew.has(c.to.node))
    .map((c) => ({
      from: { ...c.from, node: oldToNew.get(c.from.node) },
      to: { ...c.to, node: oldToNew.get(c.to.node) },
    }));
  const ok = commitGroupEdit(() => {
    editorState.counter = newCounter;
    editorState.groups.push(...definitions);
    for (const [source, target] of mappings) for (const map of workspaceMaps)
      if (map.has(source)) map.set(target, structuredClone(map.get(source)));
    working.nodes.push(...copies);
    working.connections.push(...connections);
    originals.forEach((original, i) => {
      const pos = sourcePositions[i];
      positions.set(oldToNew.get(original.id), { x: pos.x + offset, y: pos.y + offset });
    });
  });
  if (ok === false) {
    editorState.counter = oldCounter;
    const added = new Set(definitions.map(g => g.id));
    editorState.groups = editorState.groups.filter(g => !added.has(g.id));
    for (const [, target] of mappings) for (const map of workspaceMaps) map.delete(target);
    for (const copy of copies) positions.delete(copy.id);
    return false;
  }
  selection.clear();
  for (const copy of copies) selection.add(copy.id);
  editorState.selected = copies.at(-1).id;
  editorState.pending = null;
  render();
  showProperties(editorState.selected);
  updateGroupButton();
  evaluate();
  setMessage(`${verb} ${copies.length} node${copies.length === 1 ? "" : "s"}.`);
  return true;
}

export function disconnectNodePorts(id, direction) {
  const working = visibleGraph();
  const ids = new Set(selection.has(id) ? [...selection] : [id]);
  const matches = direction === "inputs" ? (c) => ids.has(c.to.node) : (c) => ids.has(c.from.node);
  const count = working.connections.filter(matches).length;
  if (!count) return;
  if (
    commitGroupEdit(() => {
      working.connections = working.connections.filter((c) => !matches(c));
    }) === false
  )
    return;
  editorState.pending = null;
  render();
  showProperties(editorState.selected);
  evaluate();
  setMessage(
    `Disconnected ${count} ${direction} connection${count === 1 ? "" : "s"} across ${ids.size} node${ids.size === 1 ? "" : "s"}.`,
  );
}
