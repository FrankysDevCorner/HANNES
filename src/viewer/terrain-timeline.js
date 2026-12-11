/** Optional, on-demand simulation timeline; never modifies the editor graph. */
import { evaluateGraph } from "../engine/core/graph.js";
import { expandGroups } from "../engine/groups/groups.js";
import { generateHeightmap } from "../engine/nodes/generators/noise/implementation.js";
import { hydraulicErosionTimeline } from "../engine/nodes/modifiers/hydraulic-erosion/implementation.js";
import { geologicalEvolution } from "../engine/nodes/modifiers/geological-evolution/implementation.js";
import { editorState } from "../editor/app/state.js";
import { showResult } from "./results.js";
const $ = (id) => document.getElementById(id);
let captured = null;
let previousPreview = null;
let capturedFingerprint = null;
let capturedScale = null;
const timelineTypes = new Set(["hydraulic-erosion", "geological-evolution"]);
const eligibleNodes = () => expandGroups(editorState.graph, editorState.groups).nodes.filter(n => timelineTypes.has(n.type));
const timelineUnit = node => node.type === "geological-evolution" ? "step" : "iteration";
let capturedUnit = "iteration";
function fingerprint() { return JSON.stringify({ graph: editorState.graph, groups: editorState.groups }); }
function refreshNodes() {
    const select = $("timeline-node"), old = select.value;
    const nodes = eligibleNodes();
    select.replaceChildren();
    for (const node of nodes) {
        const option = document.createElement("option");
        option.value = node.id;
        option.textContent = node.title || `${node.type === "geological-evolution" ? "Geological Evolution" : "Hydraulic Simulation"} (${node.id})`;
        select.append(option);
    }
    if (nodes.some(n => n.id === old))
        select.value = old;
    $("timeline-capture").disabled = !nodes.length;
    if (!nodes.length)
        $("timeline-status").textContent = "Add a Hydraulic Erosion or Geological Evolution node to capture its evolution.";
}
function sourceFor(graph, node) {
    const connection = graph.connections.find(c => c.to.node === node.id && c.to.input === "heightmap");
    if (!connection)
        return generateHeightmap({ resolution: node.parameters?.resolution ?? 256, seed: node.parameters?.seed ?? 42 });
    // Evaluate exactly the connected upstream port through a temporary output.
    // This also handles upstream groups, masks and other graph operations.
    const id = "__terrain_timeline_output__";
    if (graph.nodes.some(n => n.id === id))
        throw new Error("Reserved timeline node ID already exists");
    const temporary = { nodes: [...graph.nodes, { id, type: "output", parameters: {} }], connections: [...graph.connections, { from: { ...connection.from }, to: { node: id, input: "heightmap" } }] };
    return evaluateGraph(temporary, { outputNodeId: id }).result;
}
function drawSnapshot(canvasId, item) {
    const canvas = $(canvasId);
    const ctx = canvas.getContext("2d");
    const field = item.heightmap;
    canvas.width = field.width;
    canvas.height = field.height;
    const image = ctx.createImageData(field.width, field.height);
    // Use the same fixed elevation scale for both views, so erosion differences
    // remain visible rather than being hidden by independent normalization.
    const scale = capturedScale ?? { min: 0, max: 1 };
    const span = scale.max - scale.min || 1;
    for (let i = 0; i < field.data.length; i++) {
        const gray = Math.max(0, Math.min(255, Math.round((field.data[i] - scale.min) / span * 255)));
        const offset = i * 4;
        image.data[offset] = image.data[offset + 1] = image.data[offset + 2] = gray;
        image.data[offset + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
}
function clearSnapshotPreviews() {
    for (const side of ["before", "after"]) {
        const canvas = $(`timeline-${side}-map`);
        canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
        $(`timeline-${side}-status`).textContent = side === "before" ? "Before · capture a timeline" : "After · select an iteration";
    }
}
function restore() {
    captured = null;
    capturedFingerprint = null;
    capturedScale = null;
    capturedUnit = "iteration";
    clearSnapshotPreviews();
    $("timeline-slider").disabled = true;
    $("timeline-restore").disabled = true;
    $("timeline-step").textContent = "—";
    // Restore the current live preview rather than a potentially stale pre-capture frame.
    showResult(editorState.snapshotPreview ?? previousPreview);
    previousPreview = null;
}
export function initializeTerrainTimeline() {
    const slider = $("timeline-slider"), status = $("timeline-status");
    const timelineLabel = document.querySelector("label.terrain-timeline-scrub");
    const updateUnitLabel = () => { if (timelineLabel)
        timelineLabel.firstChild.textContent = `Captured ${capturedUnit} `; };
    // Graph rebuilds cover node additions/removals, template loads and undo/redo.
    // Avoid polling and expanding node groups while the editor is idle.
    let previousNodeSignature = null;
    function syncAvailability() {
        const signature = JSON.stringify(eligibleNodes().map(n => [n.id, n.title]));
        if (signature !== previousNodeSignature) {
            previousNodeSignature = signature;
            refreshNodes();
        }
    }
    syncAvailability();
    document.addEventListener("terraforge:graph-rendered", syncAvailability);
    $("timeline-capture").addEventListener("click", () => {
        refreshNodes();
        const graph = expandGroups(editorState.graph, editorState.groups);
        const node = graph.nodes.find(n => n.id === $("timeline-node").value);
        if (!node)
            return;
        const before = fingerprint();
        status.textContent = "Calculating snapshots";
        // Allow the status to paint before the synchronous simulation starts.
        requestAnimationFrame(() => setTimeout(() => {
            try {
                const source = sourceFor(graph, node);
                // A bounded preview protects the browser from multi-gigabyte timeline captures.
                if (source.width * source.height > 512 * 512)
                    throw new Error("Timeline capture supports up to 512 × 512 samples. Lower the source resolution for this preview.");
                const result = node.type === "geological-evolution"
                    ? geologicalEvolution(source, node.parameters ?? {}, { maxSnapshots: Number($("timeline-count").value) })
                    : hydraulicErosionTimeline(source, node.parameters ?? {}, { maxSnapshots: Number($("timeline-count").value) });
                if (fingerprint() !== before) {
                    status.textContent = "Graph changed during capture. Capture again.";
                    return;
                }
                previousPreview = editorState.snapshotPreview;
                captured = result.snapshots;
                capturedUnit = timelineUnit(node);
                updateUnitLabel();
                let min = Infinity, max = -Infinity;
                for (const item of captured)
                    for (const value of item.heightmap.data) {
                        if (value < min)
                            min = value;
                        if (value > max)
                            max = value;
                    }
                capturedScale = { min, max };
                drawSnapshot("timeline-before-map", captured[0]);
                $("timeline-before-status").textContent = `Before · ${capturedUnit} ${captured[0].iteration}`;
                capturedFingerprint = before;
                slider.max = String(captured.length - 1); // Positions represent captured states, not raw iteration numbers.
                slider.value = slider.max;
                slider.disabled = false;
                $("timeline-restore").disabled = false;
                renderStep();
                status.textContent = `${captured.length} snapshots across ${captured.at(-1).iteration} ${capturedUnit}s · ${source.width} × ${source.height}. Slider selects captured states without recomputation.`;
            }
            catch (error) {
                status.textContent = `Capture failed: ${error.message}`;
            }
        }, 0));
    });
    function renderStep() {
        if (!captured)
            return;
        if (fingerprint() !== capturedFingerprint) {
            restore();
            status.textContent = "Graph changed. Capture again to see the updated simulation.";
            return;
        }
        const item = captured[Number(slider.value)];
        $("timeline-step").textContent = String(item.iteration);
        drawSnapshot("timeline-after-map", item);
        $("timeline-after-status").textContent = `After · ${capturedUnit} ${item.iteration}`;
        showResult(item.heightmap);
    }
    slider.addEventListener("input", renderStep);
    $("timeline-restore").addEventListener("click", () => { restore(); status.textContent = "Returned to live terrain."; });
}
