import { sortOutputOptions } from "../graph/node-sorting.js";
import { isPreviewTarget } from "../../engine/core/graph.js";
import { $, editorState, nodesLayer } from "../app/state.js";
export function syncMainOutputSelector() {
    const select = $("main-output-select");
    const outputs = editorState.graph.nodes.filter(isPreviewTarget);
    if (!outputs.some((n) => n.id === editorState.selectedMainOutputId))
        editorState.selectedMainOutputId = outputs[0]?.id ?? null;
    select.replaceChildren();
    const options = outputs.map((node, index) => ({ id: node.id, label: node.title?.trim() ||
            `${node.type === "seamless-terrain-output" ? "Seamless Terrain" : node.type === "terrain-output-simple" ? "Terrain Output (Simple)" : node.type === "terrain-output-material" ? "Terrain Output (Material)" : "Terrain Output (Terrain)"} ${index + 1}` }));
    for (const record of sortOutputOptions(options)) {
        const option = document.createElement("option");
        option.value = record.id;
        option.textContent = record.label;
        select.append(option);
    }
    select.value = editorState.selectedMainOutputId ?? "";
    select.disabled = outputs.length < 2;
    $("main-output-controls").hidden = !outputs.length;
    syncPreviewTargetIndicators();
}
export function syncPreviewTargetIndicators() {
    for (const indicator of nodesLayer.querySelectorAll(".preview-target-indicator")) {
        const node = indicator.closest(".graph-node");
        const active = !editorState.activeGroupId && node.dataset.id === editorState.selectedMainOutputId;
        if (indicator.dataset.active === String(active))
            continue;
        indicator.dataset.active = String(active);
        indicator.textContent = active ? "▣ Active 3D output" : "▣ 3D output";
        indicator.title = active ? "This node feeds the 3D Preview" : "Choose this node in the 3D Preview Output selector";
    }
}
