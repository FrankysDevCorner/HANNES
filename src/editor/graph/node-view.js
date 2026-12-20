import { renderResolutionReadouts } from "./resolution-readouts.js";
import { syncPreviewTargetIndicators } from "../evaluation/main-output-selector.js";
import { updateNode } from "../library/manual-update-ui.js";
import { createLibraryUpdateButton } from "../library/update-button.js";
import { availableUpdate } from "../library/manual-updates.js";
import { applyNodeAppearance } from "./node-appearance.js";
import { applyErrorHighlight, missingRequiredPort } from "./error-highlights.js";
import {openWorldStudio} from "../properties/world/dialogs/world-studio.js";
import { applyNodeStack } from "./node-stack.js";
import { renderParameterPorts, renderGroupParameterHub } from "../groups/visual-parameter-links.js";
/** Renders graph nodes and their previews into the DOM. */
import { isPreviewTarget } from "../../engine/core/graph.js";
import {
  $,
  nodesLayer,
  positions,
  previews,
  selection,
  editorState,
  vectorPreviewModes,
} from "../app/state.js";
import { evaluate, refreshGraphView } from "../evaluation/evaluate.js";
import { isVectorPreview } from "../evaluation/previews/preview-jobs.js";
import { previewPixels } from "../evaluation/previews/preview.js";
import { VECTOR_MODES, drawVectorPreview } from "../evaluation/previews/vector-visualization.js";
import { commitGroupEdit } from "../groups/boundary.js";
import { enterGroup, visibleGraph } from "../groups/group-navigation.js";
import { renderFrames } from "./frames-view.js";
import { openBiomeEditor } from "../properties/biomes/dialogs/biome-editor.js";
import { openTerrainLayoutStudio } from "../properties/terrain/dialogs/terrain-layout-studio.js";
import { openMaterialStudio } from "../properties/materials/material-studio.js";
import { openScriptEditor } from "../properties/script/script-editor-window.js";
import { exposedPort, nodeDefinition, portKey, toggleExposedPort } from "./model.js";
import { accentForCategory, categoryForOperation } from "./node-categories.js";
import { select, showProperties, toggleSelection } from "./selection.js";
import { attachPortInteraction, drawWires, startDrag } from "./wires.js";

export function displayPreview(id, result, error, components = {}) {
  if (!previews.has(id)) return;
  const holder = nodesLayer.querySelector(`[data-id="${id}"] .node-preview`);
  if (!holder) return;
  const vector = isVectorPreview(id);
  const mode = vector ? (vectorPreviewModes.get(id) ?? "Arrows") : "Magnitude";
  holder.replaceChildren();
  if (vector) {
    const selector = document.createElement("select");
    selector.className = "vector-preview-mode";
    selector.setAttribute("aria-label", "Vector visualization mode");
    selector.title = "Vector field visualization";
    for (const name of VECTOR_MODES) {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      selector.append(option);
    }
    selector.value = mode;
    selector.addEventListener("change", (event) => {
      event.stopPropagation();
      vectorPreviewModes.set(id, selector.value);
      refreshGraphView("preview");
    });
    selector.addEventListener("pointerdown", (event) => event.stopPropagation());
    holder.append(selector);
  }
  const issue =
    error || (vector && mode !== "Magnitude" && (components.x?.error || components.y?.error));
  if (issue) {
    const message = document.createElement("span");
    message.textContent = String(issue);
    holder.append(message);
    holder.title = String(issue);
    holder.classList.add("preview-error");
    return;
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 96;
    const context = canvas.getContext("2d");
    if (vector && mode !== "Magnitude") {
      if (!components.x?.result || !components.y?.result)
        throw new Error("Vector components unavailable");
      drawVectorPreview(context, components.x.result, components.y.result, mode);
    } else {
      const pixels = previewPixels(result);
      const image = context.createImageData(96, 96);
      image.data.set(pixels);
      context.putImageData(image, 0, 0);
    }
    holder.append(canvas);
    holder.title = vector ? `Vector field · ${mode}` : `${result.width} × ${result.height}`;
    holder.classList.remove("preview-error");
  } catch (err) {
    const message = document.createElement("span");
    message.textContent = err.message;
    holder.append(message);
    holder.classList.add("preview-error");
  }
}

export { nodeRects } from "./node-rects.js";

export function render() {
  nodesLayer.replaceChildren();
  $("group-boundaries").hidden = true;
  // Group interfaces are now visible as draggable canvas nodes.
  for (const node of visibleGraph().nodes) {
    renderGraphNode(render, node);
  }
  for (const element of nodesLayer.querySelectorAll(".graph-node[data-id]"))
    applyErrorHighlight(element, visibleGraph());
  syncPreviewTargetIndicators();
  // Published ports are managed directly on internal nodes.
  renderGroupParameterHub();
  renderResolutionReadouts();
  applyNodeStack(nodesLayer, positions);
  renderFrames();
  drawWires();
  // Notify optional viewers after the graph UI has been rebuilt.
  document.dispatchEvent(new Event("hannes:graph-rendered"));
}

/** Creates the DOM element of one graph node: header, ports, preview and interaction handlers. */
function renderGraphNode(render, node) {
  const def = nodeDefinition(node),
    pos = positions.get(node.id);
  const element = document.createElement("article");
  element.className =
    "graph-node" +
    (selection.has(node.id) ? " selected" : "") +
    (node.type === "group" ? " group-node" : "") +
    (node.bypassed ? " bypassed-node" : "") +
    (node.type.startsWith("reroute-") ? " reroute-node" : "");
  element.style.left = pos.x + "px";
  element.style.top = pos.y + "px";
  element.dataset.id = node.id;
  if (node.type !== "group")
    element.style.setProperty(
      "--node-category-accent",
      accentForCategory(categoryForOperation(def)),
    );
  const head = document.createElement("div");
  head.className = "node-head";
  head.textContent = (node.bypassed ? "⏸ " : "") + (node.title?.trim() || def.label);
  applyNodeAppearance(element, head, node.appearance);
  if (availableUpdate(node, editorState.libraryEntries)) {
    head.append(createLibraryUpdateButton(document, () => updateNode(node)));
  }
  head.addEventListener("pointerdown", (e) => startDrag(e, node.id, element));
  // One double-click entry point for existing specialized node editors.
  const openNodeEditor = node.type === "biome-designer" ? () => openBiomeEditor(node) : node.type === "group"
    ? () => enterGroup(node.groupId, node.id)
    : node.type === "world" ? () => openWorldStudio(node)
    : node.type === "terrain-composer" ? () => openTerrainLayoutStudio(node)
    : node.type === "script-heightmap" ? () => openScriptEditor(node)
    : ["height-material-layers", "procedural-material-distribution"].includes(node.type)
      ? () => openMaterialStudio(node)
      : null;
  if (openNodeEditor) {
    head.title = node.type === "group"
      ? "Double-click to open group"
      : node.type === "world" ? "Double-click to open World Studio"
      : node.type === "terrain-composer" ? "Double-click to open Terrain Layout Studio"
      : node.type === "script-heightmap" ? "Double-click to open Script Editor"
      : "Double-click to open Material Studio";
    head.addEventListener("dblclick", (event) => {
      if (event.target.closest("button, select, input")) return;
      event.stopPropagation();
      openNodeEditor();
    });
  }
  head.addEventListener("click", (event) => {
    event.stopPropagation();
    if (element.dataset.suppressDragClick === "1") {
      delete element.dataset.suppressDragClick;
      return;
    }
    if (event.ctrlKey || event.metaKey) toggleSelection(node.id);
    else if (selection.size > 1 && selection.has(node.id)) return;
    else select(node.id);
  });
  if (isPreviewTarget(node)) previews.delete(node.id);
  if (isPreviewTarget(node)) {
    const indicator = document.createElement("span");
    indicator.className = "preview-target-indicator";
    head.append(indicator);
    const resolution=document.createElement("span");
    resolution.className="terminal-resolution";
    resolution.hidden=true;
    head.append(resolution);
  } else {
    const toggle = document.createElement("button");
    toggle.className = "preview-toggle";
    toggle.textContent = previews.has(node.id) ? "▣ Preview on" : "▢ Preview off";
    toggle.title = "Toggle preview for this node";
    toggle.addEventListener("click", (event) => {
      event.stopPropagation();
      if (previews.has(node.id)) previews.delete(node.id);
      else previews.add(node.id);
      render();
      refreshGraphView("preview");
    });
    head.append(toggle);
  }

  element.append(head);
  const outputs = node.type === "biome-designer"
    ? def.outputs.filter(port => !/^biome[1-8]$/.test(port.id) ||
        Number(port.id.slice(5)) <= (Array.isArray(node.parameters.biomes) ? node.parameters.biomes.length : 3))
    : def.outputs;
  const inputs = node.type === "biome-designer"
    ? def.inputs.filter(port => !/^mask[1-8]$/.test(port.id) ||
        Number(port.id.slice(4)) <= (Array.isArray(node.parameters.biomes) ? node.parameters.biomes.length : 3))
    : def.inputs;
  const rows = Math.max(inputs.length, outputs.length, 1);
  for (let i = 0; i < rows; i++) {
    const row = document.createElement("div");
    row.className = "port-row" + (editorState.activeGroupId ? " group-expose-row" : "");
    for (const side of ["input", "output"]) {
      const port = (side === "input" ? inputs : outputs)[i];
      const cell = document.createElement("div");
      cell.className = "port-cell " + side;
      if (port) {
        const dot = document.createElement("button");
        dot.className =
          "port" +
          (port.type === "vector-field"
            ? " vector-port"
            : port.type === "material"
              ? " material-port"
              : "") +
          (editorState.pending?.node === node.id &&
          editorState.pending?.port === port.id &&
          editorState.pending?.side === side
            ? " armed"
            : "");
        dot.title = `${side}: ${port.label} · Click to add a compatible node`;
        dot.setAttribute("aria-label", dot.title);
        dot.dataset.port = portKey(node.id, port.id);
        dot.dataset.side = side;
        attachPortInteraction(dot, node.id, port.id, side);
        const label = document.createElement("span");
        label.className = "port-label-stack";
        const name = document.createElement("span");
        name.className = "port-name";
        name.textContent = port.label;
        const resolution = document.createElement("small");
        resolution.className = "port-resolution";
        resolution.dataset.resolutionSide = side;
        resolution.dataset.resolutionPort = port.id;
        resolution.hidden = true;
        label.append(name, resolution);
        if (side === "input") cell.append(dot, label);
        else cell.append(label, dot);
        if (missingRequiredPort(node, port, side, visibleGraph().connections, Boolean(exposedPort(node.id, port.id, side)))) {
          const warning = document.createElement('span');
          warning.className = 'required-port-warning';
          warning.textContent = '!';
          warning.title = `Missing required ${side}: ${port.label}`;
          warning.setAttribute('aria-label', warning.title);
          if (side === 'input') cell.append(warning); else cell.prepend(warning);
        }
        if (editorState.activeGroupId) {
          const exposed = exposedPort(node.id, port.id, side);
          const toggle = document.createElement("button");
          toggle.className = "expose-port" + (exposed ? " is-exposed" : "");
          toggle.textContent = exposed ? "✓" : "↗";
          toggle.title = exposed
            ? `Hide published port: ${exposed.label ?? exposed.id}`
            : `Expose as group ${side}`;
          toggle.setAttribute("aria-label", toggle.title);
          toggle.addEventListener("click", (event) => {
            event.stopPropagation();
            toggleExposedPort(node.id, port.id, side);
          });
          if (side === "output") cell.prepend(toggle);
          else cell.append(toggle);
        }
      }
      row.append(cell);
    }
    element.append(row);
  }
  if (node.type.startsWith("reroute-")) {
    const label = document.createElement("label");
    label.className = "reroute-switch";
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = node.parameters?.enabled !== false;
    check.setAttribute("aria-label", "Connection enabled");
    label.append(check, document.createTextNode(check.checked ? "On" : "Off"));
    label.addEventListener("click", (event) => event.stopPropagation());
    check.addEventListener("change", () => {
      commitGroupEdit(() => {
        (node.parameters ??= {}).enabled = check.checked;
      });
      render();
      showProperties(editorState.selected);
      evaluate();
    });
    element.classList.toggle("reroute-off", !check.checked);
    element.append(label);
  }
  renderParameterPorts(element,node,def);
  if (previews.has(node.id)) {
    const preview = document.createElement("div");
    preview.className = "node-preview";
    preview.textContent = "Rendering";
    element.append(preview);
  }
  element.addEventListener("click", (event) => {
    if (event.target.closest("button")) return;
    if (event.ctrlKey || event.metaKey) toggleSelection(node.id);
    else select(node.id);
  });
  nodesLayer.append(element);
}
