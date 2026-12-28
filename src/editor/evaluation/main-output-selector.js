import { sortOutputOptions } from "../graph/node-sorting.js";
import { outputTargets, preferredOutput } from "./output-target.js";
import { gameNodePreferences } from "../graph/palette/game-node-preferences.js";
import { $, editorState, nodesLayer } from "../app/state.js";
let automaticNode = null;
export function chooseMainOutput(id) {
    automaticNode = null;
    editorState.selectedMainOutputId = id;
}

// Resolve before consulting the retained preview so a change of target can
// never reuse the previous terrain, including on view-only refreshes.
function currentOptions() {
    const options = outputTargets(editorState.graph);
    const target = preferredOutput(options,editorState.selectedMainOutputId,automaticNode,gameNodePreferences.visible());
    return {options,target};
}

// The local module can finish loading after the first graph evaluation.
export function needsOutputRefresh() {
    const {target} = currentOptions();
    return !!target && target.id!==editorState.selectedMainOutputId;
}

export function resolveMainOutput() {
    const {options,target} = currentOptions();
    if(!target || target.id!==editorState.selectedMainOutputId) {
        automaticNode = target?.node ?? null;
        editorState.selectedMainOutputId = target?.id ?? null;
        editorState.mainOutputCheck = null;
    }
    return options;
}

export function syncMainOutputSelector(options=resolveMainOutput()) {
    const select = $("main-output-select");
    select.replaceChildren();
    for (const record of sortOutputOptions(options)) {
        const option = document.createElement("option");
        option.value = record.id;
        option.textContent = record.label;
        select.append(option);
    }
    select.value = editorState.selectedMainOutputId ?? "";
    select.disabled = options.length < 2;
    $("main-output-controls").hidden = !options.length;
    syncPreviewTargetIndicators();
    document.dispatchEvent(new Event('hannes:main-output-changed'));
}
export function syncPreviewTargetIndicators() {
    for (const indicator of nodesLayer.querySelectorAll(".preview-target-indicator")) {
        const node = indicator.closest(".graph-node");
        const active = !editorState.activeGroupId && node.dataset.id === editorState.selectedMainOutputId;
        if (indicator.dataset.active === String(active))
            continue;
        indicator.dataset.active = String(active);
        indicator.textContent = active ? "▣ Active 3D output" : "▣ 3D output";
        indicator.title = active ? "This node feeds the 3D View" : "Choose this node in the 3D View Output selector";
    }
}
