import { compareChoice } from "../app/state.js";
import { visibleGraph } from "../groups/group-navigation.js";
import { comparisonPair } from "../evaluation/comparison/comparison-pair.js";
import { lessons } from "../../academy/academy-content.js";
import { registerInspectorRefresh } from "./inspector-refresh.js";
import { openWorldStudio } from "./world/dialogs/world-studio.js";
import { worldDimensions } from "../../engine/nodes/compositing/world/definition.js";
import { openTerrainLayoutStudio } from "./terrain/dialogs/terrain-layout-studio.js";
import { refreshExposedLabels } from "../../engine/groups/group-parameters.js";
import { editorState } from "../app/state.js";
import { evaluate } from "../evaluation/evaluate.js";
import { nodeAt, nodeDefinition } from "../graph/model.js";
import { render } from "../graph/node-view.js";
import { enterGroup } from "../groups/group-navigation.js";
import { captureHistory, commitHistory } from "../project/history-controller.js";
import { openBiomeEditor } from "./biomes/dialogs/biome-editor.js";
import { renderBiomeControls } from "./biomes/biome-controls.js";
import { renderMaterialLayerControls } from "./materials/material-studio.js";
import { renderSculptPainter } from "./terrain/sculpt-painter.js";
import { renderSplineEditor } from "./terrain/spline-editor.js";
import { renderGroupMaterialEditors } from "./groups/material-editors.js";
import { renderParameterRow } from "./parameters/parameter-row.js";
import { renderCurveRemapEditor } from "./terrain/curve-remap.js";
import { renderHeightBandActions, renderDomainControls, renderNormalizeActions } from "./terrain/range-actions.js";
import { renderImageUpload, renderColorInput } from "./parameters/image-and-color.js";
import { renderScriptControls } from "./script/control-editor.js";
import { renderScriptInputs } from "./script/input-editor.js";
import { renderScriptOutputs } from "./script/output-editor.js";
import { renderMaterialChannels } from "./terrain/material-channels.js";

export function renderNodeProperties(id, pane) {
  pane.replaceChildren();
  if (!id) {
    pane.textContent = "Select a node to edit its parameters.";
    return;
  }
  const node = nodeAt(id),
    def = nodeDefinition(node);
  // Selected-node inspector: controls live in the dedicated Properties panel.
  renderTitleFields(pane, node, def);
  const pair = comparisonPair(visibleGraph(), id, nodeDefinition);
  if (pair) {
    const compare = document.createElement("button");
    compare.type = "button";
    compare.className = "material-studio-launch";
    compare.textContent = "Compare Before / After";
    compare.title = "Compare the connected heightmap input with this node’s output";
    compare.onclick = () => {
      const current = comparisonPair(visibleGraph(), id, nodeDefinition);
      if (!current) return;
      Object.assign(compareChoice, current);
      document.dispatchEvent(new CustomEvent("terraforge:show-workspace-panel", {detail: "compare"}));
      evaluate();
    };
    pane.append(compare);
  }
  if (node.type === "world") {
    const button=document.createElement('button');button.className='material-studio-launch';button.textContent='Open World Studio';button.onclick=()=>openWorldStudio(node);pane.append(button);
    const info=document.createElement('p');info.className='hint';try{const d=worldDimensions(node.parameters.worldResolution,node.parameters.worldGrid);info.textContent=`${d.size} × ${d.size} · ${d.grid} × ${d.grid} tiles · ${d.tile} px per tile`;}catch(e){info.textContent=e.message;}pane.append(info);return;
  }
  if (node.type === "terrain-composer") { const button = document.createElement("button"); button.className = "material-studio-launch"; button.textContent = "Open Terrain Layout Studio"; button.onclick = () => openTerrainLayoutStudio(node); pane.append(button); }
  if (node.type === "group") {
    renderGroupEditButton(pane, node);
  }
  // A group can contain complete material setups. Make their existing Material
  // Studio editors reachable without hunting through the internal node graph.
  if (node.type === "group") {
    renderGroupMaterialEditors(pane, node);
  }
  if (node.type === "biome-designer") { renderBiomeControls(node, pane); const button=document.createElement("button");button.className="material-studio-launch";button.textContent="Open Biome Editor";button.onclick=()=>openBiomeEditor(node);pane.append(button); }
  if (node.type === "sculpt-layer") renderSculptPainter(node, pane);
  if (node.type === "spline") pane.splineRepaint = renderSplineEditor(node,pane);
  if (["mask-painter", "field-painter"].includes(node.type)) renderSculptPainter(node, pane);
  if (["height-material-layers", "pbr-material-layers", "procedural-material-distribution"].includes(node.type))
    renderMaterialLayerControls(node, pane);
  for (const p of ["height-material-layers", "pbr-material-layers", "biome-designer"].includes(node.type)
    ? []
    : def.parameters.filter((p) => p.id !== "coordinateSpace")) {
    if (node.type === "stylized-material" && !editorState.activeGroupId) {
      if (p.type === "color" && node.parameters.palette !== "Custom") continue;
      if (p.id === "bands" && node.parameters.style !== "Toon") continue;
      if (p.id === "cells" && node.parameters.style !== "Low Poly") continue;
    }
    if (node.type === "material-mask" && p.id === "channels" && !editorState.activeGroupId) renderMaterialChannels(pane, node, p);
    else if (p.type === "image") renderImageUpload(pane, node, p);
    else if (p.type === "color") renderColorInput(pane, node, p);
    else renderParameterRow(id, pane, node, p);
  }
  if (node.type === "script-heightmap") {
    const refreshInspector = () => renderNodeProperties(id, pane);
    renderScriptControls(pane, node, refreshInspector);
    renderScriptInputs(pane, node, refreshInspector);
    renderScriptOutputs(pane, node, refreshInspector);
  }
  if (node.type === "curve-remap" && node.parameters.mode === "anchors") {
    renderCurveRemapEditor(id, pane, node);
  }
  if (node.type === "height-band-mask") {
    renderHeightBandActions(id, pane, node);
  }
  if (node.type === "slope-mask" || node.type === "domain-warp") {
    renderDomainControls(id, pane, node);
  }
  if (node.type === "remap") {
    renderNormalizeActions(id, pane, node);
  }
}

/** Heading and the editable display title of the node. */
function renderTitleFields(pane, node, def) {
  const heading = document.createElement("h3");
  heading.textContent = def.label ?? node.type;
  const helpButton=document.createElement('button');helpButton.type='button';helpButton.className='compact-help';helpButton.textContent='?';helpButton.title=def.description || 'Open Node Handbook';helpButton.setAttribute('aria-label','Open Node Handbook');helpButton.onclick=()=>document.dispatchEvent(new CustomEvent('terraforge:open-node-handbook',{detail:{type:node.type}}));heading.append(helpButton);
  const lesson=lessons.find(l=>l.nodes?.includes(node.type));
  if(lesson){const academy=document.createElement('button');academy.type='button';academy.className='compact-help';academy.textContent='▤';academy.title=`Academy: ${lesson.title}`;academy.setAttribute('aria-label',academy.title);academy.onclick=()=>document.dispatchEvent(new CustomEvent('terraforge:open-academy',{detail:{lesson:lesson.id}}));heading.append(academy);}
  pane.append(heading);
  const titleLabel = document.createElement("label");
  titleLabel.className = "property";
  titleLabel.textContent = "Node title";
  const titleInput = document.createElement("input");
  titleInput.type = "text";
  titleInput.maxLength = 80;
  titleInput.value = node.title ?? "";
  titleInput.placeholder = def.label ?? node.type;
  titleInput.title = "Display title only; node type and ID stay unchanged";
  titleInput.addEventListener("change", () => {
    const next = titleInput.value.trim();
    if (next === (node.title ?? "")) return;
    const before = captureHistory();
    if (next) node.title = next;
    else delete node.title;
    refreshExposedLabels(editorState.groups);
    render();
    commitHistory(before);
    evaluate();
  });
  titleLabel.append(titleInput);
  pane.append(titleLabel);
}

/** Button that opens the selected Nodegroup for editing. */
function renderGroupEditButton(pane, node) {
  const editGraph = document.createElement("button");
  editGraph.type = "button";
  editGraph.className = "material-studio-launch";
  editGraph.textContent = "Open Node Editor";
  editGraph.title = "Edit the internal nodes, connections and published group interfaces";
  editGraph.addEventListener("click", () => enterGroup(node.groupId, node.id));
  pane.append(editGraph);
}

// Material Studio refreshes through the inspector bridge.
registerInspectorRefresh(renderNodeProperties);
