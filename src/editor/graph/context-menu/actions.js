import { openGodotExportDialog } from "../../export/godot/export.js";
import { $, editorState, selection, positions } from "../../app/state.js";
import { evaluate } from "../../evaluation/evaluate.js";
import {
  dissolveGroupById, enterGroup, makeGroup, saveWorkspace, visibleGraph,
} from "../../groups/group-navigation.js";
import { openTemplateDialog, saveSelectedGroupToLibrary } from "../../library/dialogs/custom-node-dialog.js";
import { publishNode, updateNode } from "../../library/manual-update-ui.js";
import { availableUpdate, sourceEntry } from "../../library/manual-updates.js";
import { captureHistory, commitHistory } from "../../project/history-controller.js";
import { copySelectedNodes, cutSelectedNodes, pasteCopiedNodes } from "../clipboard.js";
import { openNodeAppearance } from "../dialogs/node-appearance-dialog.js";
import { createFrame, createNote } from "../frames-view.js";
import { connect, createNode, deleteNodeById, disconnectNodePorts, duplicateNodesByIds, isBoundaryId, nodeDefinition } from "../model.js";
import { render } from "../node-view.js";
import { select } from "../selection.js";
import { alignSelectedNodes, autoArrangeGraph, fitGraph } from "../view-transform.js";
import { exportSingleNode, exportNodeMaterialPreset } from "../../export/packages/single-node.js";
import { isPreviewTarget } from "../../../engine/core/graph.js";
import { nodeExportAction } from "./export-action.js";

import { suggestNodes } from "./suggestions.js";
import { availableDefinitions } from "../palette/node-catalog.js";

const action = (id, label, icon, run, options = {}) => ({ id, label, icon, run, ...options });
const section = (id, title, items) => ({ id, title, items: items.filter(Boolean) });

function editSection() {
  const selected = visibleGraph().nodes.filter(node => selection.has(node.id));
  const canCopy = selected.some(node => !isBoundaryId(node.id));
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+";
  const alignment = ["left", "right", "top", "bottom"].map(direction =>
    action(`edit.align-${direction}`, `Align ${direction[0].toUpperCase() + direction.slice(1)}`, `align-${direction}`,
      () => alignSelectedNodes(direction), { disabled: selected.length < 2 }),
  );
  for (const [direction, label] of [["horizontal", "Horizontally"], ["vertical", "Vertically"]]) {
    alignment.push(action(`edit.distribute-${direction}`, `Distribute ${label}`, `distribute-${direction}`,
      () => alignSelectedNodes(direction), {
        disabled: selected.length < 3,
        title: selected.length < 3 ? "Select at least three nodes" : "Equal spacing between node edges",
      }));
  }
  return section("edit", "Edit", [
    action("edit.cut", "Cut", "cut", cutSelectedNodes, { shortcut: mod + "X", disabled: !canCopy }),
    action("edit.copy", "Copy", "copy", copySelectedNodes, { shortcut: mod + "C", disabled: !canCopy }),
    action("edit.paste", "Paste", "paste", pasteCopiedNodes, {
      shortcut: mod + "V", disabled: !editorState.graphClipboard?.nodes.length,
    }),
    { id: "edit.align", label: "Align Nodes", icon: "arrange", children: alignment },
  ]);
}

function createGroupAction() {
  return selection.size >= 2 && action("group.create", `Create Group (${selection.size})`, "group", makeGroup);
}

function saveGroupAction() {
  return editorState.activeGroupId && action("group.save", "Save Group", "save", () => {
    saveWorkspace();
    $("save-project").click();
  });
}

function toggleBypass(node) {
  const before = captureHistory();
  if (node.bypassed) delete node.bypassed;
  else node.bypassed = true;
  render();
  evaluate();
  commitHistory(before);
}

export function nodeActionSections(node) {
  const { id } = node;
  const definition = nodeDefinition(node);
  const canBypass = definition?.outputs?.length
    && !["output", "seamless-terrain-output", "multi-channel-output"].includes(node.type);
  const exportNode = nodeExportAction(node, definition);
  const multiple = selection.size > 1;
  const affected = new Set(selection.has(id) ? selection : [id]);
  const connections = visibleGraph().connections;
  const suggestions = !multiple && !node.bypassed && positions.has(id)
    ? suggestNodes(node, definition, availableDefinitions(), visibleGraph(), Boolean(editorState.activeGroupId), null, true) : [];
  return [
    editSection(),
    section("suggestions", null, [suggestions.length && {
      id: "node.suggestions", label: "Suggested Nodes", icon: "node",
      children: suggestions.map(item => action(`suggest.${item.type}`, item.label, "node", () => {
        const pos = positions.get(id);
        if (!pos) return;
        let y = pos.y;
        const x = pos.x + 320;
        while ([...positions.values()].some(p => Math.abs(p.x - x) < 280 && Math.abs(p.y - y) < 260)) y += 280;
        const created = createNode(item.type, x, y);
        if (typeof created === "string") connect(id, item.output, created, item.input);
      }, { reason: item.reason, title: item.reason })),
    }]),
    section("node", "Node", [
      action("node.duplicate", multiple ? `Duplicate selected (${selection.size})` : "Duplicate node", "copy",
        () => duplicateNodesByIds(selection.has(id) ? [...selection] : [id])),
      canBypass && action("node.toggle-bypass", node.bypassed ? "Enable node" : "Bypass node",
        node.bypassed ? "enable" : "bypass", () => toggleBypass(node)),
      action("node.appearance", "Appearance", "settings", () => openNodeAppearance(node)),
      exportNode && action("node.export", "Export", "export", exportNode),
      isPreviewTarget(node) && action("node.export-godot", "Export for Godot", "export", () => openGodotExportDialog(id)),
      isPreviewTarget(node) && node.type !== "seamless-terrain-output" && action("node.export-all", "Export All Outputs (ZIP)", "export", () => exportSingleNode(id)),
      ["height-material-layers","pbr-material-layers"].includes(node.type) && action("node.export-material-preset", "Export Material Preset", "export", () => exportNodeMaterialPreset(id)),
    ]),
    section("create", "Create", [
      action("frame.create", "Create Frame from Selection", "frame", () => createFrame()),
      createGroupAction(),
    ]),
    section("group", "Group", [
      sourceEntry(node, editorState.libraryEntries)
        && action("group.publish", "Publish to Library", "node", () => publishNode(node)),
      availableUpdate(node, editorState.libraryEntries)
        && action("group.update", "Update from Library", "node", () => updateNode(node)),
      saveGroupAction(),
      node.type === "group" && action("group.open", "Open Node Editor", "open", () => enterGroup(node.groupId, id)),
      node.type === "group" && action("group.save-custom", "Save as Custom Node", "custom", () => {
        select(id);
        saveSelectedGroupToLibrary();
      }),
      node.type === "group" && action("group.ungroup", "Ungroup", "ungroup", () => dissolveGroupById(id)),
    ]),
    section("connections", "Connections", [
      connections.some(edge => affected.has(edge.to.node))
        && action("node.disconnect-inputs", multiple ? "Disconnect selected inputs" : "Disconnect inputs", "disconnect",
          () => disconnectNodePorts(id, "inputs")),
      connections.some(edge => affected.has(edge.from.node))
        && action("node.disconnect-outputs", multiple ? "Disconnect selected outputs" : "Disconnect outputs", "disconnect",
          () => disconnectNodePorts(id, "outputs")),
    ]),
    section("help", "Help", [
      action("node.handbook", "Node Handbook", "book", () => {
        document.dispatchEvent(new CustomEvent("terraforge:open-node-handbook", { detail: { type: node.type } }));
      }),
    ]),
    section("delete", null, [
      action("node.delete", multiple ? `Delete selected (${selection.size})` : "Delete node", "trash",
        () => deleteNodeById(id), { danger: true }),
    ]),
  ];
}

export function workspaceActionSections(point) {
  const { x, y, zoom } = editorState.viewport;
  const position = { x: (point.x - x) / zoom, y: (point.y - y) / zoom };
  return [
    editSection(),
    section("create", "Create", [
      action("frame.create", selection.size ? "Create Frame from Selection" : "Create Frame", "frame",
        () => createFrame(position)),
      action("note.create", "Create Sticky Note", "note", () => createNote(position)),
      createGroupAction(),
    ]),
    section("group", "Group", [
      saveGroupAction(),
      editorState.activeGroupId && action("group.save-custom", "Save as Custom Node", "custom", () => {
        saveWorkspace();
        openTemplateDialog(null, editorState.activeGroupId);
      }),
    ]),
    section("view", "View", [
      action("view.fit", "Fit to graph", "fit", fitGraph),
      action("view.arrange", "Auto arrange", "arrange", autoArrangeGraph),
    ]),
  ];
}
