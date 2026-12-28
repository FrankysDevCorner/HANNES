import { libraryDialog } from '../shared/dialogs/form-dialog.js';
/** Entering/leaving Nodegroups, creating and dissolving groups, workspace save/restore. */
import { createGroupFromSelection } from "../../engine/groups/group-authoring.js";
import { dissolveGroupInstance } from "../../engine/groups/group-dissolve.js";
import { expandGroups } from "../../engine/groups/groups.js";
import {
  $,
  GROUP_INPUT_ID,
  GROUP_OUTPUT_ID,
  boundaryPositions,
  groupLayouts,
  groupPreviews,
  groupViewports,
  navigationStack,
  positions,
  previews,
  selection,
  editorState,
} from "../app/state.js";
import { evaluate, refreshGraphView } from "../evaluation/evaluate.js";
import { defaultParameters, isBoundaryId, nodeAt, setMessage, uid } from "../graph/model.js";
import { render } from "../graph/node-view.js";
import { select } from "../graph/selection.js";
import { applyViewport, fitGraph } from "../graph/view-transform.js";
import { captureHistory, commitHistory } from "../project/history-controller.js";
import { commitGroupEdit, validateGroupEditGraph } from "./boundary.js";
import { breadcrumbTitle } from "./breadcrumb-title.js";
import { reconcileGroupLayouts } from "./group-layouts.js";

export function updateGroupButton() {
  $("create-group").disabled = selection.size < 2;
  $("selection-count").textContent = `${selection.size} selected`;
}

export async function makeGroup() {
  const graphAtOpen = visibleGraph();
  const selectedAtOpen = [...selection];
  try {
    let suffix = 1;
    while (editorState.groups.some((group) => group.id === `group-${suffix}`)) suffix++;
    const groupId = `group-${suffix}`;
    const result = await libraryDialog("Create Group", [{key: "name", label: "Name", value: `Group ${suffix}`, required: true, maxLength: 60}], "Create");
    if (!result || visibleGraph() !== graphAtOpen || selectedAtOpen.length !== selection.size || selectedAtOpen.some(id => !selection.has(id)) || editorState.groups.some(g => g.id === groupId)) return;
    const name = result.name;
    const before = captureHistory();
    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length > 60) throw new Error("Group name must contain 1–60 characters.");
    const id = uid();
    const chosen = [...selection];
    const coords = chosen.map((n) => positions.get(n));
    const x = Math.min(...coords.map((p) => p.x)),
      y = Math.min(...coords.map((p) => p.y));
    const parent = visibleGraph();
    if (editorState.activeGroupId && (parent.parameters ?? []).some(p => [p.to, ...(p.links ?? [])].some(t => chosen.includes(t?.node))))
      throw new Error("Disconnect group parameter links before nesting their targets.");
    const created = createGroupFromSelection(parent, editorState.groups, chosen, groupId, id, editorState.activeGroupId ? parent : null);
    created.template.name = trimmedName;
    created.instance.title = trimmedName;
    if (editorState.activeGroupId) {
      const originalNodes = parent.nodes,
        originalConnections = parent.connections;
      const oldGroups = editorState.groups;
      const oldInputs = parent.inputs, oldOutputs = parent.outputs;
      try {
        parent.nodes = created.graph.nodes;
        parent.connections = created.graph.connections;
        Object.assign(parent, created.interfaceUpdates);
        editorState.groups = created.groups;
        validateGroupEditGraph(expandGroups(editorState.graph, editorState.groups));
      } catch (error) {
        parent.nodes = originalNodes;
        parent.connections = originalConnections;
        parent.inputs = oldInputs; parent.outputs = oldOutputs;
        editorState.groups = oldGroups;
        throw error;
      }
    } else {
      editorState.graph = { ...created.graph, frames: editorState.graph.frames };
      editorState.groups = created.groups;
    }
    for (const n of chosen) {
      positions.delete(n);
      previews.delete(n);
    }
    positions.set(id, { x, y });
    selection.clear();
    selection.add(id);
    editorState.selected = id;
    editorState.pending = null;
    render();
    select(id);
    evaluate();
    updateGroupButton();
    commitHistory(before);
    setMessage(`Created ${trimmedName} from ${chosen.length} nodes.`);
    document.dispatchEvent(new CustomEvent("hannes:mascot-action", { detail: { action: "group" } }));
  } catch (error) {
    setMessage(error.message, true);
  }
}

export function groupById(id) {
  return editorState.groups.find((g) => g.id === id);
}

/** @returns {import("../../engine/core/types.js").Graph} The open group, or the root graph. */
export function visibleGraph() {
  return /** @type {any} */ (editorState.activeGroupId ? groupById(editorState.activeGroupId) : editorState.graph);
}

export function snapshotWorkspace() {
  return {
    positions: new Map([...positions].map(([id, p]) => [id, { ...p }])),
    previews: new Set(previews),
    viewport: { ...editorState.viewport },
  };
}

export function restoreWorkspace(workspace) {
  positions.clear();
  previews.clear();
  for (const [id, p] of workspace.positions) positions.set(id, { ...p });
  for (const id of workspace.previews) previews.add(id);
  editorState.viewport = { ...workspace.viewport };
  applyViewport();
}

export function saveWorkspace() {
  if (editorState.activeGroupId) {
    const layout = new Map([...positions].map(([id, p]) => [id, { ...p }]));
    const boundary = boundaryPositions.get(editorState.activeGroupId);
    if (boundary) {
      layout.set(GROUP_INPUT_ID, { ...boundary.input });
      layout.set(GROUP_OUTPUT_ID, { ...boundary.output });
    }
    groupLayouts.set(editorState.activeGroupId, layout);
    groupPreviews.set(editorState.activeGroupId, new Set(previews));
    groupViewports.set(editorState.activeGroupId, { ...editorState.viewport });
  } else editorState.rootState = snapshotWorkspace();
}

export function enterGroup(groupId, instanceId) {
  const group = groupById(groupId);
  if (!group) return setMessage(`Unknown group ${groupId}`, true);
  if (editorState.activeGroupId === groupId || navigationStack.some((x) => x.groupId === groupId))
    return setMessage("Recursive group navigation is not allowed.", true);
  saveWorkspace();
  navigationStack.push({ groupId: editorState.activeGroupId, instanceId });
  editorState.activeGroupId = groupId;
  const layout = new Map(
    Object.entries(
      reconcileGroupLayouts([group], {
        [groupId]: Object.fromEntries(groupLayouts.get(groupId) ?? []),
      })[groupId],
    ),
  );
  if (layout.has(GROUP_INPUT_ID) && layout.has(GROUP_OUTPUT_ID))
    boundaryPositions.set(groupId, {
      input: { ...layout.get(GROUP_INPUT_ID) },
      output: { ...layout.get(GROUP_OUTPUT_ID) },
    });
  const internalLayout = new Map([...layout].filter(([id]) => !isBoundaryId(id)));
  restoreWorkspace({
    positions: internalLayout,
    previews: groupPreviews.get(groupId) ?? new Set(),
    viewport: groupViewports.get(groupId) ?? { x: 0, y: 0, zoom: 1 },
  });
  selection.clear();
  editorState.selected = null;
  editorState.pending = null;
  updateNavigation();
  render();
  select(null);
  refreshGraphView("navigation");
  if (!groupViewports.has(groupId)) fitGraph();
}

export function leaveGroup() {
  navigateToDepth(navigationStack.length - 1);
}

export function navigateToDepth(depth) {
  if (!editorState.activeGroupId || !Number.isInteger(depth) || depth < 0 || depth >= navigationStack.length) return;
  saveWorkspace();
  editorState.activeGroupId = navigationStack[depth]?.groupId ?? null;
  navigationStack.splice(depth);
  const target = editorState.activeGroupId
    ? {
        positions: new Map(
          [...groupLayouts.get(editorState.activeGroupId)].filter(([id]) => !isBoundaryId(id)),
        ),
        previews: groupPreviews.get(editorState.activeGroupId),
        viewport: groupViewports.get(editorState.activeGroupId),
      }
    : editorState.rootState;
  restoreWorkspace(target);
  selection.clear();
  editorState.selected = null;
  editorState.pending = null;
  updateNavigation();
  render();
  select(null);
  refreshGraphView("navigation");
}

export function updateNavigation() {
  const nav = $("group-navigation");
  nav.hidden = false;
  $("back-to-graph").disabled = !editorState.activeGroupId;
  const path = $("group-breadcrumb");
  path.replaceChildren();
  const levels = [...navigationStack.map(x => x.groupId), editorState.activeGroupId];
  levels.forEach((id, depth) => {
    if (depth) {
      const separator = document.createElement('span');
      separator.textContent = '›'; separator.setAttribute('aria-hidden', 'true'); path.append(separator);
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = id ? breadcrumbTitle(id, navigationStack[depth - 1], editorState.graph, editorState.groups) : '⌂';
    button.title = id ? button.textContent : 'Main Graph';
    button.setAttribute('aria-label', button.title);
    if (depth === levels.length - 1) button.setAttribute('aria-current', 'location');
    else button.onclick = () => navigateToDepth(depth);
    path.append(button);
  });
  path.scrollLeft = path.scrollWidth;
  $("create-group").disabled = selection.size < 2;
  $("reset-graph").disabled = false;
}

export function addInternalNode(type, x, y) {
  const group = groupById(editorState.activeGroupId);
  const id = uid();
  const node = { id, type, parameters: {...defaultParameters(type)} };
  if (
    commitGroupEdit(() => {
      group.nodes.push(node);
    }) === false
  )
    return;
  positions.set(id, { x, y });
  render();
  select(id);
  document.dispatchEvent(new CustomEvent("hannes:node-created", { detail: { type } }));
  document.dispatchEvent(new CustomEvent("hannes:mascot-action", { detail: { action: "node", nodeId: id } }));
  evaluate();
  return id;
}

export function dissolveGroupById(id) {
  const node = nodeAt(id);
  if (!node || node.type !== "group") return;
  const before = captureHistory();
  const parent = visibleGraph();
  try {
    const { graph: expanded, ids, interfaceUpdates } = dissolveGroupInstance(parent, editorState.groups, id);
    const oldNodes = parent.nodes,
      oldConnections = parent.connections;
    const oldInterface = Object.fromEntries(Object.keys(interfaceUpdates).map(key => [key, parent[key]]));
    parent.nodes = expanded.nodes;
    parent.connections = expanded.connections;
    Object.assign(parent, interfaceUpdates);
    try {
      expandGroups(editorState.graph, editorState.groups);
    } catch (error) {
      parent.nodes = oldNodes;
      parent.connections = oldConnections;
      Object.assign(parent, oldInterface);
      throw error;
    }
    const base = positions.get(id) ?? { x: 80, y: 80 };
    const layout = groupLayouts.get(node.groupId);
    const entries = [...ids].map(([oldId, newId], i) => ({ oldId, newId, i }));
    const known = entries.map((e) => layout?.get(e.oldId)).filter(Boolean);
    const minX = known.length ? Math.min(...known.map((p) => p.x)) : 0;
    const minY = known.length ? Math.min(...known.map((p) => p.y)) : 0;
    const notes = (groupById(node.groupId)?.frames ?? []).filter((f) => f.kind === "note");
    if (notes.length)
      (parent.frames ??= []).push(
        ...notes.map((f) => ({ ...f, x: base.x + f.x - minX, y: base.y + f.y - minY })),
      );
    for (const e of entries) {
      const pos = layout?.get(e.oldId) ?? { x: (e.i % 3) * 245, y: Math.floor(e.i / 3) * 165 };
      positions.set(e.newId, { x: base.x + pos.x - minX, y: base.y + pos.y - minY });
    }
    positions.delete(id);
    previews.delete(id);
    selection.clear();
    editorState.selected = null;
    editorState.pending = null;
    render();
    select(null);
    evaluate();
    commitHistory(before);
    setMessage(`Ungrouped ${id} into ${entries.length} nodes.`);
  } catch (error) {
    setMessage(`Cannot ungroup: ${error.message}`, true);
  }
}
