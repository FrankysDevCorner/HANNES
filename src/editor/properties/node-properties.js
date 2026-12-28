import { renderSettlementStatus } from "./terrain/settlement-status.js";
import { pointPlacementTypes } from "../../engine/nodes/game-design/placement.js";
import { hybridGenerators } from "../../engine/resolution/node-resolution-policy.js";
import { groupById, visibleGraph } from "../groups/group-navigation.js";
import { renderRoadPoints } from "../../viewer/road-path.js";
import { renderPresets } from "./presets.js";
import { relatedLessons } from "../../academy/academy-content.js";
import { registerInspectorRefresh } from "./inspector-refresh.js";
import { openWorldStudio } from "./world/dialogs/world-studio.js";
import { worldDimensions } from "../../engine/nodes/compositing/world/definition.js";
import { openTerrainLayoutStudio } from "./terrain/dialogs/terrain-layout-studio.js";
import { refreshExposedLabels } from "../../engine/groups/group-parameters.js";
import { editorState } from "../app/state.js";
import { nodeAt, nodeDefinition } from "../graph/model.js";
import { enterGroup } from "../groups/group-navigation.js";
import { changeProject } from "../project/change-project.js";
import { openBiomeEditor } from "./biomes/dialogs/biome-editor.js";
import { renderBiomeControls } from "./biomes/biome-controls.js";
import { renderMaterialLayerControls } from "./materials/material-studio.js";
import { renderVegetationControls } from "./terrain/vegetation-controls.js";
import { renderSculptPainter } from "./terrain/sculpt-painter.js";
import { renderSplineEditor } from "./terrain/spline-editor.js";
import { renderGroupMaterialEditors } from "./groups/material-editors.js";
import { renderParameterRow } from "./parameters/parameter-row.js";
import { renderCurveRemapEditor } from "./terrain/curve-remap.js";
import { renderHeightBandActions, renderDomainControls, renderNormalizeActions } from "./terrain/range-actions.js";
import { renderImageUpload, renderColorInput } from "./parameters/image-and-color.js";
import { openScriptEditor } from "./script/script-editor-window.js";
import { renderMaterialChannels } from "./terrain/material-channels.js";
export function renderNodeProperties(id, pane) {
    pane.replaceChildren();
    if (!id) {
        pane.textContent = "Select a node to edit its parameters.";
        return;
    }
    const node = nodeAt(id), def = nodeDefinition(node);
    // Selected-node inspector: controls live in the dedicated Properties panel.
    renderTitleFields(pane, node, def);
    if (node.type === "settlement") renderSettlementStatus(node,pane);
    renderPresets(pane, node, def);
    if (node.type === "script-heightmap") {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "material-studio-launch";
        button.textContent = "Open Script Editor";
        button.onclick = () => openScriptEditor(node);
        pane.append(button);
        return;
    }
    if (node.type === "world") {
        const button = document.createElement('button');
        button.className = 'material-studio-launch';
        button.textContent = 'Open World Studio';
        button.onclick = () => openWorldStudio(node);
        pane.append(button);
        const info = document.createElement('p');
        info.className = 'hint';
        try {
            const d = worldDimensions(node.parameters.worldResolution, node.parameters.worldGrid);
            info.textContent = `${d.size} × ${d.size} px · ${d.grid} × ${d.grid} tiles · ${d.tile} px per tile`;
        }
        catch (e) {
            info.textContent = e.message;
        }
        pane.append(info);
        return;
    }
    if (node.type === "terrain-composer") {
        const button = document.createElement("button");
        button.className = "material-studio-launch";
        button.textContent = "Open Terrain Layout Studio";
        button.onclick = () => openTerrainLayoutStudio(node);
        pane.append(button);
    }
    if (node.type === "group") {
        renderGroupEditButton(pane, node);
    }
    // A group can contain complete material setups. Make their existing Material
    // Studio editors reachable without hunting through the internal node graph.
    if (node.type === "group") {
        renderGroupMaterialEditors(pane, node);
    }
    if (node.type === "biome-designer") {
        renderBiomeControls(node, pane);
        const button = document.createElement("button");
        button.className = "material-studio-launch";
        button.textContent = "Open Biome Studio";
        button.onclick = () => openBiomeEditor(node);
        pane.append(button);
    }
    if (node.type==="vegetation")renderVegetationControls(node,pane);
    if (node.type === "sculpt-layer")
        renderSculptPainter(node, pane);
    if (node.type === "spline")
        pane.splineRepaint = renderSplineEditor(node, pane);
    if (["mask-painter", "field-painter"].includes(node.type))
        renderSculptPainter(node, pane);
    if (["height-material-layers", "pbr-material-layers", "procedural-material-distribution"].includes(node.type))
        renderMaterialLayerControls(node, pane);
    const connectedReference = hybridGenerators.has(node.type) && (
        visibleGraph().connections.some(c => c.to.node === id && c.to.input === 'heightmap') ||
        (editorState.activeGroupId && groupById(editorState.activeGroupId)?.inputs.some(c => c.to.node === id && c.to.input === 'heightmap')));
    for (const p of ["height-material-layers", "pbr-material-layers", "biome-designer"].includes(node.type)
        ? []
        : def.parameters.filter((p) => p.id !== "coordinateSpace")) {
        if (hybridGenerators.has(node.type)) {
            if (p.id === "resolutionMode" && !connectedReference && !editorState.activeGroupId) continue;
            if (p.id === "resolution" && connectedReference && node.parameters.resolutionMode !== "Custom" && !editorState.activeGroupId) continue;
        }
        if (node.type === "slope-mask" && p.id !== "units") {
            const relative = ["strength","low","high","feather"].includes(p.id);
            if (relative === (node.parameters.units === "Degrees")) continue;
        }
        if (node.type === "stylized-material" && !editorState.activeGroupId) {
            if (p.type === "color" && node.parameters.palette !== "Custom")
                continue;
            if (p.id === "bands" && node.parameters.style !== "Toon")
                continue;
            if (p.id === "cells" && node.parameters.style !== "Low Poly")
                continue;
        }
        if (node.type==="water-body" && node.parameters.mode==="Manual region" && ["minArea","minDepth"].includes(p.id) && !editorState.activeGroupId) continue;
        if (pointPlacementTypes.includes(node.type) && p.id === "points") {
            renderRoadPoints(node, pane);
            continue;
        }
        if (node.type === "building-pad" && p.id === "height" && node.parameters.target !== "Manual" && !editorState.activeGroupId)
            continue;
        if (node.type === "material-mask" && p.id === "channels" && !editorState.activeGroupId)
            renderMaterialChannels(pane, node, p);
        else if (p.type === "image")
            renderImageUpload(pane, node, p);
        else if (p.type === "color")
            renderColorInput(pane, node, p);
        else
            renderParameterRow(id, pane, node, p);
    }
    if (node.type === "curve-remap" && node.parameters.mode === "anchors") {
        renderCurveRemapEditor(id, pane, node);
    }
    if (node.type === "height-band-mask") {
        renderHeightBandActions(id, pane, node);
    }
    if ((node.type === "slope-mask" && node.parameters.units !== "Degrees") || node.type === "domain-warp") {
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
    const helpButton = document.createElement('button');
    helpButton.type = 'button';
    helpButton.className = 'compact-help';
    helpButton.textContent = '?';
    helpButton.title = def.description || 'Open Node Handbook';
    helpButton.setAttribute('aria-label', 'Open Node Handbook');
    helpButton.onclick = () => document.dispatchEvent(new CustomEvent('hannes:open-node-handbook', { detail: { type: node.type } }));
    heading.prepend(helpButton);
    heading.classList.add("property-help-caption");
    pane.append(heading);
    const related = relatedLessons(node.type);
    if (related.length) {
        const links = document.createElement("details");
        links.className = "related-lessons";
        const summary = document.createElement("summary");
        summary.title = "Related lessons (Shift+L)";
        summary.setAttribute("aria-keyshortcuts", "Shift+L");
        summary.textContent = "Academy · " + related.length + (related.length === 1 ? " lesson" : " lessons");
        links.append(summary);
        for (const lesson of related) {
            const link = document.createElement("button");
            link.textContent = lesson.title + " · " + lesson.minutes + " min";
            link.title = lesson.goal;
            link.onclick = () => document.dispatchEvent(new CustomEvent("hannes:open-academy", {detail:{lesson:lesson.id}}));
            links.append(link);
        }
        pane.append(links);
    }
    const titleLabel = document.createElement("label");
    titleLabel.className = "property property-compact-field";
    const caption = document.createElement("span");
    caption.className = "property-caption";
    caption.textContent = "Node title";
    titleLabel.append(caption);
    const titleInput = document.createElement("input");
    titleInput.type = "text";
    titleInput.maxLength = 80;
    titleInput.value = node.title ?? "";
    titleInput.placeholder = def.label ?? node.type;
    titleInput.title = "Display title only; node type and ID stay unchanged";
    titleInput.addEventListener("change", () => {
        const next = titleInput.value.trim();
        if (next === (node.title ?? ""))
            return;
        changeProject(() => {
            if (next)
                node.title = next;
            else
                delete node.title;
            refreshExposedLabels(editorState.groups);
        }, { update: "labels", redraw: true });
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
