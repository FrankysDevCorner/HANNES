import { refreshVegetationControls } from "../../properties/terrain/vegetation-controls.js";
import { refreshWaterControls } from "../../../viewer/road-path.js";
import { planSettlementStatus, finishSettlementStatus } from "../../properties/terrain/settlement-status.js";
import { terrainPlacementTypes } from "../../../engine/nodes/game-design/placement.js";
import { clearResolutionReadouts, updateResolutionReadouts } from "../../graph/resolution-readouts.js";
import { instanceKey, terrainScope } from "../../app/terrain-scope.js";
import { nodePreviewGraph } from "../../graph/node-preview-graph.js";
import { drawWires } from "../../graph/wires.js";
import { evaluationInsights } from "../performance/evaluation-insights.js";
import { expandGroups } from "../../../engine/groups/groups.js";
import { notify3DSculptAvailability } from "../../app/sculpt-3d.js";
import { previews, scheduler, editorState, vectorPreviewModes, navigationStack, compareChoice } from "../../app/state.js";
import { setMessage } from "../../app/status-message.js";
import { replaceErrorHighlights, applyErrorHighlight } from "../../graph/error-highlights.js";
import { displayPreview } from "../../graph/node-view.js";
import { visibleGraph } from "../../groups/group-navigation.js";
import { previewSignature, partitionPreviews } from "./preview-retention.js";
import { planNodePreviews } from "./preview-plan.js";
import { isVectorPreview, previewJob, vectorComponentJob } from "./preview-jobs.js";
import { resolveMainOutput, syncMainOutputSelector } from "../main-output-selector.js";
import { vectorPilotOptIn, cancelScriptEvaluation, dispatchEvaluation, jobUsesScript } from "../dispatch.js";
import { comparisonJobs } from "../comparison/comparison-jobs.js";
import { evaluationProgressMessage } from "./preview-refresh.js";
import { ViewCache, compactComparison, retainedMainRecord, deferViewRefresh } from "./view-cache.js";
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
const viewCache = new ViewCache();
let visibleView = null;
let activeRequest = null;

function rememberMain(entry) {
  const result = entry?.result && !entry.error ? entry.result : null;
  editorState.snapshotPreview = result;
  const metadata = result?.metadata;
  const hasScript = n=>n.type==='script-heightmap';
  const inspectScripts = editorState.graph.nodes.some(hasScript) ||
    editorState.groups.some(g=>g.nodes.some(hasScript));
  editorState.mainOutputCheck = {
    id:editorState.selectedMainOutputId, failed:!result,
    nonPlanar:Boolean(metadata?.spherical || metadata?.seamlessTerrain?.gridSize>1),
    script:!!entry && inspectScripts && jobUsesScript({graph:editorState.graph,outputNodeId:editorState.selectedMainOutputId})
  };
  document.dispatchEvent(new Event('hannes:main-output-changed'));
  lastMain = {result, outputId:editorState.selectedMainOutputId, entry};
  return result;
}
function reportMainStatus(entry, renderResult = false, retained = false) {
  const result = entry?.result && !entry.error ? entry.result : null;
  if (result) {
    if (renderResult) editorState.resultCallback(result);
    setMessage(editorState.activeGroupId
      ? `Editing ${editorState.activeGroupId} · ${result.width} × ${result.height}`
      : retained
        ? `Ready · ${result.width} × ${result.height} · Terrain unchanged`
        : `Ready · ${entry.executionOrder.length} nodes evaluated · ${result.width} × ${result.height}`);
    return;
  }
  if (!editorState.selectedMainOutputId) {
    if (renderResult) editorState.resultCallback(null, ADD_OUTPUT);
    setMessage(editorState.graph.nodes.length ? ADD_OUTPUT : "Add a generator and connect its Heightmap to Terrain Output.");
    return;
  }
  const missingHeightmap = entry?.nodeId === editorState.selectedMainOutputId
    && entry?.error?.startsWith("missing required connection:")
    && entry.error.endsWith(".heightmap");
  if (renderResult) editorState.resultCallback(null, missingHeightmap ? CONNECT_HEIGHTMAP :
    "No terrain to preview. Check the graph status for details.");
  if (missingHeightmap) setMessage("Connect a Heightmap to Terrain Output.");
  else setMessage(entry?.error ?? "No terrain data: a bypassed node may have disconnected the output.", true, entry?.nodeId);
}

/** Presentation events cannot invalidate an unchanged root terrain. If its
 * latest evaluation is already in flight, finish it exactly once then refresh
 * the newest view, without displaying the departed group's preview results.
 */
export function refreshGraphView(reason = "navigation") {
  if (activeRequest?.hasMain && deferViewRefresh(activeRequest,editorState.evaluationRequestId,reason)) {
    showBusy([{key:"main"}]);
    setMessage("Calculating · Continuing current terrain");
    return;
  }
  evaluate({reuseMain:true,viewRefresh:reason});
}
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
function previewHolder(id) { return [...document.querySelectorAll("#nodes-layer .graph-node[data-id]")].find(el => el.dataset.id === id)?.querySelector(".node-preview"); }
export function evaluate({ reuseMain = false, viewRefresh = null, previewOnly = false } = {}) {
  // Support R2's internal preview-only option while routing all presentation
  // events through the same retained-main policy.
  viewRefresh ??= previewOnly ? "preview" : null;
  const outputOptions = resolveMainOutput();
  const previous = reuseMain ? retainedMainRecord(lastMain,editorState.selectedMainOutputId,editorState.snapshotPreview) : null;
  const viewOnly = !!(viewRefresh && previous);
  const mainSettled = !!previous && (viewOnly || !!previous.result);
  const retained = mainSettled ? previous.entry : null;
  const onlyPreviews = viewOnly && viewRefresh === "preview" && !editorState.padEdit && !editorState.brushEdit;
  const graphScope = visibleGraph();
  const instancePath = navigationStack.map(item => item.instanceId);
  const scopeView = viewOnly ? viewCache.get(instancePath,graphScope) : viewCache.invalidate(instancePath,graphScope);
  if (!viewOnly) {
    document.dispatchEvent(new Event("hannes:evaluation-started"));
    clearResolutionReadouts();
  }
  if (!mainSettled) {
    editorState.snapshotPreview = null;
    editorState.mainOutputCheck = null;
    lastMain = null;
  }
  if (visibleView !== scopeView) {
    Object.assign(compareChoice, scopeView.choice ?? {before:"",after:""});
    visibleView = scopeView;
  }
  const retainedPreviews = scopeView.previews;
  const planned = planNodePreviews(previews, {
    previewJob, isVectorPreview, vectorComponentJob,
    vectorMode: id => vectorPreviewModes.get(id) ?? "Arrows",
  });
  const {pending: jobs, reused, signatures} = partitionPreviews(planned, retainedPreviews, job => {
    try {
      if (vectorPilotOptIn()) return null;
      const signature = previewSignature(expandGroups(job.graph, editorState.groups), job.outputNodeId);
      return signature === null ? null : JSON.stringify([signature, vectorPreviewModes.get(job.key.split(':')[1]) ?? 'Arrows', vectorPilotOptIn()]);
    } catch { return null; }
  }, (id,old) => viewOnly && old.mode === (vectorPreviewModes.get(id) ?? "Arrows"));
  for (const [id, old] of reused) {
    const holder = previewHolder(id);
    if (holder && holder !== old.holder) holder.replaceWith(old.holder);
  }
  const retainedRows = reused.map(([id]) => ({key:`preview:${id}`,phase:"Node preview",status:"Retained — not dispatched",visits:0,hits:0,misses:0,ms:null}));
  const compareVisible = !document.getElementById("compare-view")?.hidden;
  const comparisonKey = JSON.stringify(compareChoice);
  const cachedComparison = compareVisible && viewOnly &&
    scopeView.comparison?.key === comparisonKey ? scopeView.comparison : null;
  const comparison = comparisonJobs(compareVisible && !cachedComparison);
  scopeView.choice = {...compareChoice};
  jobs.push(...comparison.jobs);
  const comparisonEntries = cachedComparison?.entries ?? [];
  function presentComparison(results) {
    if (!compareVisible) return;
    if (cachedComparison) {
      editorState.comparisonCallback(cachedComparison.frames);
      return;
    }
    const pair = {...comparison.errors};
    const entries = results.filter(entry=>entry.key.startsWith("compare:"));
    for (const entry of entries) pair[entry.key.slice(8)] = entry.error
      ? {error:entry.error} : {result:entry.result};
    const frames = Object.fromEntries(["before","after"].map(side=>[side,compactComparison(pair[side])]));
    scopeView.comparison = entries.some(entry=>entry.error) ? null : {
      key:JSON.stringify(scopeView.choice), frames,
      entries:entries.map(({result,...entry})=>entry),
    };
    editorState.comparisonCallback(frames);
  }
  syncMainOutputSelector(outputOptions);
  notify3DSculptAvailability();
  if (editorState.selectedMainOutputId && !mainSettled)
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
  if (!viewOnly || pad) {
    editorState.padSample=null;
    const water=pad||directPad;
    if(water?.type==="water-body")refreshWaterControls(water);
  }
  const fieldNode = editorState.brushEdit || (pad?.type === "spline" ? pad : null);
  const expanded = !!editorState.activeGroupId && !!(fieldNode || pad);
  const surfaceGraph = expanded ? terrainScope().graph : editorState.graph;
  const overlay = fieldNode && (fieldNode.type === "spline" || editorState.brushMask);
  const reference = overlay && surfaceGraph.connections.find(c =>
    c.to.node === instanceKey(fieldNode.id) && c.to.input === "heightmap");
  if ((!viewOnly || fieldNode) && !(fieldNode?.type==="vegetation" && editorState.fieldSample?.node===fieldNode))
    editorState.fieldSample = null;
  if (fieldNode) {
    // Separate preview jobs preserve the actual output for snapshots and export.
    let syntheticId = "__field_surface__";
    const ids = new Set(surfaceGraph.nodes.map(n => n.id));
    while (ids.has(syntheticId) || ids.has(syntheticId + "_magnitude")) syntheticId += "_";
    const graph = nodePreviewGraph(surfaceGraph, instanceKey(fieldNode.id), { syntheticId, groups: editorState.groups, outputPort: fieldNode.type==="vegetation"?"mask":null });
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
    jobs.push({ key:"pad",expanded,phase: pad.type === "river-path" ? "River Path" : pad.type === "road-path" ? "Road / Path" : pad.type === "building-pad" ? "Building Pad" : pad.type === "bridge-anchors" ? "Bridge Anchors" : pad.type === "settlement" ? "Settlement" : pad.type === "water-body" ? "Water Body" : pad.type === "player-spawn" ? "Player Spawn" : pad.type === "asset-placement" ? "Asset Anchors" : "Exclusion Zone",outputNodeId:syntheticId,graph });
  }
  const settlementStatus=onlyPreviews || viewOnly && ["comparison","labels"].includes(viewRefresh) && !pad && !fieldNode ? null : planSettlementStatus(pad,retained);
  if(settlementStatus?.job) jobs.push(settlementStatus.job);
  const updateResolutions = results => updateResolutionReadouts(graphScope,instancePath.join('/'),
    [...comparisonEntries,...reused.map(([,old])=>old.resolutions),...results]);
  const updateHighlights = results => {
    replaceErrorHighlights(graphScope, [...comparisonEntries, ...results], instancePath);
    for (const el of document.querySelectorAll("#nodes-layer .graph-node[data-id]"))
      applyErrorHighlight(el, visibleGraph());
  };
  drawWires();
  showBusy(jobs);
  if (!jobs.length) {
    showBusy();
    // Only invalidate a pending live view job (or a real data edit). A
    // presentation-only no-op must not cancel an unrelated export.
    if (!viewOnly || activeRequest?.requestId === editorState.evaluationRequestId) {
      ++editorState.evaluationRequestId;
      scheduler.cancel();
      cancelScriptEvaluation();
    }
    activeRequest = null;
    const entries = retained ? [retained] : [];
    updateHighlights(entries);
    updateResolutions(entries);
    finishSettlementStatus(settlementStatus,entries);
    presentComparison([]);
    drawWires();
    const insights = evaluationInsights([], [], retained, 0);
    insights.rows.push(...retainedRows);
    showPerformance([], null, "none", insights);
    if (!mainSettled) rememberMain(null);
    reportMainStatus(retained, !mainSettled, mainSettled);
    return;
  }
  setMessage(scheduler.busy
    ? "Calculating · Waiting for previous task"
    : evaluationProgressMessage(jobs[0], 0, jobs.length));
  document.dispatchEvent(new CustomEvent("hannes:mascot-action", { detail: { action: "calculate" } }));
  const dispatchStarted = performance.now();
  const request = {requestId:editorState.evaluationRequestId+1,hasMain:jobs.some(job=>job.key==="main"),refresh:null};
  activeRequest = request;
  dispatchEvaluation(jobs, (results, worker) => {
    activeRequest = null;
    if (request.refresh) {
      // The terrain did not change; only the view did. Do not apply previews
      // or local diagnostics from the old scope to the new DOM.
      const main = results.find(entry=>entry.key==="main");
      rememberMain(main);
      reportMainStatus(main,true);
      showBusy();
      refreshGraphView(request.refresh);
      return;
    }
    const insights = evaluationInsights(jobs, results, retained, performance.now() - dispatchStarted);
    insights.rows.push(...retainedRows);
    showBusy();
    updateHighlights(retained ? [...results, retained] : results);
    updateResolutions(retained ? [...results, retained] : results);
    finishSettlementStatus(settlementStatus,retained ? [...results,retained] : results);
    document.dispatchEvent(new CustomEvent("hannes:mascot-action", { detail: { action: results.some(entry => entry.error) || !retained && !results.some(entry => (["main","pad","field"].includes(entry.key) && entry.result || entry.key==="settlement-status" && (entry.profile || entry.resolutionProfile))) ? "failed" : "complete" } }));
    const trace = [];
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
      if (holder?.querySelector('canvas') && !holder.classList.contains('preview-error'))
        retainedPreviews.set(id, {signature, mode:vectorPreviewModes.get(id) ?? "Arrows", holder,resolutions:{key:entry.key,profile:entry.profile,resolutionProfile:entry.resolutionProfile,executionOrder:entry.executionOrder}});
    }
    drawWires(); // Preview and diagnostic DOM may have changed port positions.
    presentComparison(results);
    showPerformance(trace, results.at(-1)?.cacheDiagnostics, worker ? "worker" : "fallback", insights);
    const mainValid = !!rememberMain(main);
    const activePad = editorState.padEdit === pad ? pad : null;
    const activeField = fieldNode && (fieldNode === editorState.brushEdit || fieldNode === activePad);
    if (!activePad && !activeField && !mainValid) {
      reportMainStatus(main,!mainSettled,mainSettled);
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
      if (surface?.result && (!overlay || field?.result)) editorState.fieldSample = {node:fieldNode, surface:surface.result, mask:overlay ? field.result : null};
      else editorState.fieldSample=null;
      if(fieldNode.type==="vegetation")refreshVegetationControls(fieldNode,!!reference);
    }
    if (activePad && surface?.result?.metadata?.spherical) surface = {error:"Use a planar reference terrain."};
    if ((activePad || directPad) && surface?.result) {
      const node=activePad||directPad,metadata=surface.result.metadata;
      editorState.padSample={node,height:metadata?.padHeight};
      if(node.type==="water-body") {
        editorState.padSample.water=metadata;
        refreshWaterControls(node);
      }
    }
    if (!mainSettled || pad || fieldNode) editorState.resultCallback(surface?.result, "Cannot preview this terrain node. Check its terrain input.");
    if (!surface?.result) {
      setMessage(surface?.error || "Cannot preview this terrain node.", true);
      return;
    }
    if (!mainValid || !editorState.activeGroupId && (activePad || activeField) && surface.result !== main.result) {
      setMessage(`Ready · Local editing preview · ${surface.result.width} × ${surface.result.height}`);
      return;
    }
    reportMainStatus(main,false,mainSettled);
  }, progress => {
    setMessage(evaluationProgressMessage(jobs[progress.jobIndex], progress.jobIndex, jobs.length, progress.node));
  });
}
