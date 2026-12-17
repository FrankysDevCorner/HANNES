import { planSettlementStatus, finishSettlementStatus } from "../../properties/terrain/settlement-status.js";
import { terrainPlacementTypes } from "../../../engine/nodes/game-design/placement.js";
import { clearResolutionReadouts, updateResolutionReadouts } from "../../graph/resolution-readouts.js";
import { instanceKey, terrainScope } from "../../app/terrain-scope.js";
import { nodePreviewGraph } from "../../graph/node-preview-graph.js";
import { drawWires } from "../../graph/wires.js";
import { evaluationInsights } from "../performance/evaluation-insights.js";
import { isPreviewTarget } from "../../../engine/core/graph.js";
import { expandGroups } from "../../../engine/groups/groups.js";
import { notify3DSculptAvailability } from "../../app/sculpt-3d.js";
import { previews, scheduler, editorState, vectorPreviewModes, navigationStack } from "../../app/state.js";
import { setMessage } from "../../app/status-message.js";
import { replaceErrorHighlights, applyErrorHighlight } from "../../graph/error-highlights.js";
import { displayPreview } from "../../graph/node-view.js";
import { visibleGraph } from "../../groups/group-navigation.js";
import { previewSignature, partitionPreviews } from "./preview-retention.js";
import { planNodePreviews } from "./preview-plan.js";
import { isVectorPreview, previewJob, vectorComponentJob } from "./preview-jobs.js";
import { syncMainOutputSelector } from "../main-output-selector.js";
import { vectorPilotOptIn, cancelScriptEvaluation, dispatchEvaluation } from "../dispatch.js";
import { comparisonJobs } from "../comparison/comparison-jobs.js";
import { showPerformance } from "../performance/performance-report.js";

function showBusy(jobs = []) {
  const keys = new Set(jobs.map(job => job.key));
  for (const el of document.querySelectorAll("#nodes-layer [data-id]")) {
    el.querySelector(".node-preview")?.classList.toggle("hannes-calculating", keys.has(`preview:${el.dataset.id}`));
  }
  document.getElementById("preview-panel")?.classList.toggle("hannes-main-calculating", ["main","pad","field","reference"].some(key=>keys.has(key)));
}

const ADD_OUTPUT = "Add a Terrain Output node from the Nodes palette.";
const CONNECT_HEIGHTMAP = "Connect a Heightmap to Terrain Output. Click its Heightmap port to add a compatible node.";

let lastMain = null;
// Leaving a local edit restores only the actual project result, never the temporary job.
export function restoreMainPreview() {
  const result = editorState.snapshotPreview;
  editorState.resultCallback(result, editorState.selectedMainOutputId ?
    "No terrain to preview. Check the graph status for details." : ADD_OUTPUT);
  if (!document.getElementById("graph-status").textContent.startsWith("Ready · Local editing preview")) return;
  if (result && lastMain?.result === result) {
    setMessage(editorState.activeGroupId
      ? `Editing ${editorState.activeGroupId} · ${result.width} × ${result.height}`
      : `Ready · ${lastMain.entry.executionOrder.length} nodes evaluated · ${result.width} × ${result.height}`);
  } else setMessage(editorState.selectedMainOutputId ? "No terrain to preview. Check the graph status for details." : ADD_OUTPUT);
}
const retainedPreviews = new Map();
let previewScope = null;
function previewHolder(id) { return [...document.querySelectorAll("#nodes-layer .graph-node[data-id]")].find(el => el.dataset.id === id)?.querySelector(".node-preview"); }
export function evaluate({ reuseMain = false } = {}) {
  const retained = reuseMain && editorState.snapshotPreview && lastMain?.result === editorState.snapshotPreview && lastMain.outputId === editorState.selectedMainOutputId ? lastMain.entry : null;
  document.dispatchEvent(new Event("hannes:evaluation-started"));
  clearResolutionReadouts();
  if (!retained) editorState.snapshotPreview = null;
  const planned = planNodePreviews(previews, {
    previewJob, isVectorPreview, vectorComponentJob,
    vectorMode: id => vectorPreviewModes.get(id) ?? "Arrows",
  });
  const scope = visibleGraph();
  if (scope !== previewScope) { retainedPreviews.clear(); previewScope = scope; }
  const {pending: jobs, reused, signatures} = partitionPreviews(planned, retainedPreviews, job => {
    try {
      if (vectorPilotOptIn()) return null;
      const signature = previewSignature(expandGroups(job.graph, editorState.groups), job.outputNodeId);
      return signature === null ? null : JSON.stringify([signature, vectorPreviewModes.get(job.key.split(':')[1]) ?? 'Arrows', vectorPilotOptIn()]);
    } catch { return null; }
  });
  for (const [id, old] of reused) {
    const holder = previewHolder(id);
    if (holder && holder !== old.holder) holder.replaceWith(old.holder);
  }
  const retainedRows = reused.map(([id]) => ({key:`preview:${id}`,phase:"Node preview",status:"Retained — not dispatched",visits:0,hits:0,misses:0,ms:null}));
  const comparison = comparisonJobs();
  jobs.push(...comparison.jobs);
  const outputs = editorState.graph.nodes.filter(isPreviewTarget);
  syncMainOutputSelector();
  notify3DSculptAvailability();
  if (editorState.selectedMainOutputId && !retained)
    jobs.push({
      key: "main",
      phase: "Main graph (worker)",
      outputNodeId: editorState.selectedMainOutputId,
      graph: editorState.graph,
    });
  // Placement needs a local reference even when its terrain port is not connected.
  const pad = editorState.padEdit;
  const direct = editorState.graph.connections.find(c => c.to.node === editorState.selectedMainOutputId &&
    c.to.input === "heightmap" && c.from.output === "heightmap");
  const directPad = editorState.graph.nodes.find(n => n.id === direct?.from.node && terrainPlacementTypes.includes(n.type) && n.type !== "exclusion-zone");
  editorState.padSample = null;
  const fieldNode = editorState.brushEdit || (pad?.type === "spline" ? pad : null);
  const expanded = !!editorState.activeGroupId && !!(fieldNode || pad);
  const surfaceGraph = expanded ? terrainScope().graph : editorState.graph;
  const overlay = fieldNode && (fieldNode.type === "spline" || editorState.brushMask);
  const reference = overlay && surfaceGraph.connections.find(c =>
    c.to.node === instanceKey(fieldNode.id) && c.to.input === "heightmap");
  editorState.fieldSample = null;
  if (fieldNode) {
    // Separate preview jobs preserve the actual output for snapshots and export.
    let syntheticId = "__field_surface__";
    const ids = new Set(surfaceGraph.nodes.map(n => n.id));
    while (ids.has(syntheticId) || ids.has(syntheticId + "_magnitude")) syntheticId += "_";
    const graph = nodePreviewGraph(surfaceGraph, instanceKey(fieldNode.id), { syntheticId, groups: editorState.groups });
    jobs.push({ key:"field", expanded, phase:"Painted field", outputNodeId:syntheticId, graph });
    if (reference) {
      const connections = [...graph.connections.slice(0,-1), { from:reference.from, to:{node:syntheticId,input:"heightmap"} }];
      jobs.push({ key:"reference", expanded, phase:"Reference terrain", outputNodeId:syntheticId, graph:{nodes:graph.nodes,connections} });
    }
  } else if (pad) {
    let syntheticId = "__pad_surface__";
    const ids = new Set(surfaceGraph.nodes.map(n => n.id));
    while (ids.has(syntheticId) || ids.has(syntheticId + "_magnitude")) syntheticId += "_";
    const graph = nodePreviewGraph(surfaceGraph, instanceKey(pad.id), { syntheticId, groups: editorState.groups });
    if(pad.type==="exclusion-zone") {
      const reference=surfaceGraph.connections.find(c=>c.to.node===instanceKey(pad.id) && c.to.input==="heightmap");
      if(reference) graph.connections[graph.connections.length-1]={from:reference.from,to:{node:syntheticId,input:"heightmap"}};
    }
    jobs.push({ key:"pad",expanded,phase: pad.type === "river-path" ? "River Path" : pad.type === "road-path" ? "Road / Path" : pad.type === "building-pad" ? "Building Pad" : pad.type === "bridge-anchors" ? "Bridge Anchors" : pad.type === "settlement" ? "Settlement" : "Exclusion Zone",outputNodeId:syntheticId,graph });
  }
  const settlementStatus=planSettlementStatus(pad,retained);
  if(settlementStatus?.job) jobs.push(settlementStatus.job);
  const graphScope = visibleGraph();
  const instancePath = navigationStack.map(item => item.instanceId);
  const updateResolutions = results => updateResolutionReadouts(graphScope,instancePath.join('/'),
    [...reused.map(([,old])=>old.resolutions),...results]);
  const updateHighlights = results => {
    replaceErrorHighlights(graphScope, results, instancePath);
    for (const el of document.querySelectorAll("#nodes-layer .graph-node[data-id]"))
      applyErrorHighlight(el, visibleGraph());
  };
  drawWires();
  showBusy(jobs);
  if (!jobs.length && retained) {
    showBusy();
    editorState.comparisonCallback(comparison.errors);
    ++editorState.evaluationRequestId;
    scheduler.cancel();
    cancelScriptEvaluation();
    const insights = evaluationInsights([], [], retained, 0);
    insights.rows.push(...retainedRows);
    updateHighlights([retained]);
    updateResolutions([retained]);
    finishSettlementStatus(settlementStatus,[retained]);
    drawWires();
    showPerformance([], null, "none", insights);
    return;
  }
  if (!jobs.length) {
    ++editorState.evaluationRequestId;
    scheduler.cancel();
    cancelScriptEvaluation();
    updateHighlights([]);
    finishSettlementStatus(settlementStatus,[]);
    drawWires();
    document.dispatchEvent(new CustomEvent("hannes:mascot-action", { detail: { action: "failed" } }));
    showBusy();
    const insights = evaluationInsights([], [], null, 0);
    insights.rows.push(...retainedRows);
    showPerformance([], null, "none", insights);
    editorState.resultCallback(null, ADD_OUTPUT);
    editorState.comparisonCallback(comparison.errors);
    setMessage(editorState.graph.nodes.length ? ADD_OUTPUT : "Add a generator and connect its Heightmap to Terrain Output.");
    return;
  }
  setMessage("Calculating previews and main graph");
  document.dispatchEvent(new CustomEvent("hannes:mascot-action", { detail: { action: "calculate" } }));
  const dispatchStarted = performance.now();
  dispatchEvaluation(jobs, (results, worker) => {
    const insights = evaluationInsights(jobs, results, retained, performance.now() - dispatchStarted);
    insights.rows.push(...retainedRows);
    showBusy();
    updateHighlights(retained ? [...results, retained] : results);
    updateResolutions(retained ? [...results, retained] : results);
    finishSettlementStatus(settlementStatus,retained ? [...results,retained] : results);
    document.dispatchEvent(new CustomEvent("hannes:mascot-action", { detail: { action: results.some(entry => entry.error) || !retained && !results.some(entry => (["main","pad","field"].includes(entry.key) && entry.result || entry.key==="settlement-status" && (entry.profile || entry.resolutionProfile))) ? "failed" : "complete" } }));
    const trace = [];
    const comparisonResults = { ...comparison.errors };
    let main = retained;
    const vectorResults = new Map();
    for (const entry of results) {
      if (entry.key.startsWith("vector:")) {
        const [, id, component] = entry.key.split(":");
        if (!vectorResults.has(id)) vectorResults.set(id, {});
        vectorResults.get(id)[component] = entry;
      }
      if (entry.profile)
        trace.push({
          phase: worker ? entry.phase : entry.phase.replace(" (worker)", " (fallback)"),
          profile: entry.profile,
        });
      if (entry.key.startsWith("preview:")) continue;
      else if (entry.key.startsWith("compare:"))
        comparisonResults[entry.key.slice(8)] = entry.error
          ? { error: entry.error }
          : { result: entry.result };
      else if (entry.key === "main") main = entry;
    }
    for (const entry of results) {
      if (entry.key.startsWith("preview:") && previews.has(entry.key.slice(8)))
        displayPreview(
          entry.key.slice(8),
          entry.result,
          entry.error,
          vectorResults.get(entry.key.slice(8)),
        );
    }
    for (const entry of results) {
      if (!entry.key.startsWith("preview:") || entry.error || !entry.result) continue;
      const id = entry.key.slice(8), holder = previewHolder(id);
      const signature = signatures.get(id);
      if (signature != null && holder?.querySelector('canvas') && !holder.classList.contains('preview-error'))
        retainedPreviews.set(id, {signature, holder,resolutions:{key:entry.key,profile:entry.profile,resolutionProfile:entry.resolutionProfile,executionOrder:entry.executionOrder}});
    }
    drawWires(); // Preview and diagnostic DOM may have changed port positions.
    editorState.comparisonCallback(comparisonResults);
    showPerformance(trace, results.at(-1)?.cacheDiagnostics, worker ? "worker" : "fallback", insights);
    const mainValid = !!(main?.result && !main.error);
    editorState.snapshotPreview = mainValid ? main.result : null;
    lastMain = mainValid ? { result: main.result, outputId: editorState.selectedMainOutputId, entry: main } : null;
    const activePad = editorState.padEdit === pad ? pad : null;
    const activeField = fieldNode && (fieldNode === editorState.brushEdit || fieldNode === activePad);
    if (!activePad && !activeField && !mainValid) {
      if (!outputs.length) {
        editorState.resultCallback(null, ADD_OUTPUT);
        setMessage(editorState.graph.nodes.length ? ADD_OUTPUT : "Add a generator and connect its Heightmap to Terrain Output.");
        return;
      }
      const missingHeightmap = main?.nodeId === editorState.selectedMainOutputId
        && main?.error?.startsWith("missing required connection:")
        && main.error.endsWith(".heightmap");
      if (missingHeightmap) {
        editorState.resultCallback(null, CONNECT_HEIGHTMAP);
        setMessage("Connect a Heightmap to Terrain Output.");
      } else {
        editorState.resultCallback(null, "No terrain to preview. Check the graph status for details.");
        setMessage(main?.error ?? "No terrain data: a bypassed node may have disconnected the output.", true, main?.nodeId);
      }
      return;
    }
    const failedPreview = results.find(entry => entry.error && entry.key.startsWith("preview:") && previews.has(entry.key.slice(8)));
    if (failedPreview) document.dispatchEvent(new CustomEvent("hannes:mascot-action", { detail: { action: "error", message: failedPreview.error, nodeId: failedPreview.nodeId } }));
    let surface = activePad && (activePad !== directPad || !mainValid) ? results.find(entry => entry.key === "pad") : main;
    if (activeField) {
      const field = results.find(entry => entry.key === "field");
      surface = field;
      if (field?.result && overlay) {
        surface = reference ? results.find(entry => entry.key === "reference") :
          {result:{width:2,height:2,data:new Float32Array(4).fill(.5),metadata:{}}};
      }
      if (surface?.result?.metadata?.spherical) surface = {error:"Use a planar reference terrain."};
      if (surface?.result) editorState.fieldSample = {node:fieldNode, surface:surface.result, mask:overlay ? field.result : null};
    }
    if (activePad && surface?.result?.metadata?.spherical) surface = {error:"Use a planar reference terrain."};
    if ((activePad || directPad) && surface?.result) editorState.padSample = { node: activePad || directPad, height: surface.result.metadata?.padHeight };
    if (!retained || pad || fieldNode) editorState.resultCallback(surface?.result, "Cannot preview this terrain node. Check its terrain input.");
    if (!surface?.result) {
      setMessage(surface?.error || "Cannot preview this terrain node.", true);
      return;
    }
    if (!mainValid || !editorState.activeGroupId && (activePad || activeField) && surface.result !== main.result) {
      setMessage(`Ready · Local editing preview · ${surface.result.width} × ${surface.result.height}`);
      return;
    }
    setMessage(
      editorState.activeGroupId
        ? `Editing ${editorState.activeGroupId} · ${main.result.width} × ${main.result.height}`
        : `Ready · ${main.executionOrder.length} nodes evaluated · ${main.result.width} × ${main.result.height}`,
    );
  });
}
