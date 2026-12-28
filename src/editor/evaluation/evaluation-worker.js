import { evaluateScriptGraph } from "../../engine/script/script-graph-evaluation.js";
import { prepareWaterPreview } from "./previews/water-preview-data.js";
import { DiagnosticCache } from "./diagnostic-cache.js";
import { evaluateGraph, evaluateGraphCooperatively } from "../../engine/core/graph.js";
import { runVectorPilot, unpackVectorPilot } from "../../engine/resolution/experimental-vector-pilot.js";

// One worker-local cache shared by all evaluation phases, across refreshes.
const cache = new DiagnosticCache();
let active;
const yieldToMessages = () => new Promise(resolve => setTimeout(resolve, 0));
self.onmessage = async (event) => {
  if (event.data.cancel !== undefined) {
    if (active?.id === event.data.cancel) active.controller.abort();
    return;
  }
  const { id, jobs, cacheBudget, cancelSuperseded = false, reportProgress = false } = event.data;
  if (Number.isSafeInteger(cacheBudget) && cacheBudget > 0) cache.setBudget(cacheBudget);
  const controller = new AbortController();
  active = {id, controller};
  const results = [];
  for (const [jobIndex, job] of jobs.entries()) {
    if (cancelSuperseded) await yieldToMessages();
    if (controller.signal.aborted) break;
    const report = node => {
      if (reportProgress && !controller.signal.aborted) self.postMessage({id, progress:{jobIndex, node}});
    };
    report(null);
    try {
      if (job.denied) throw Error('Script execution was not approved.');
      const water=prepareWaterPreview(job.graph,job);
      if (job.runApprovedScript) {
        const evaluation = await evaluateScriptGraph(job.graph, {
          outputNodeId:job.outputNodeId, signal:controller.signal, cache, profile:true, worldTileCapture:water.worldTileCapture,
        });
        const {executionOrder,profile}=evaluation;
        results.push({key:job.key, phase:job.phase, result:job.key==="settlement-status"?undefined:water.finish(evaluation), executionOrder, resolutionProfile:profile});
        cache.trim();
        continue;
      }
      // Evaluate exactly once. The opt-in pilot validates and serializes the
      // already computed raster instead of recomputing the entire graph.
      const options = {
        outputNodeId: job.outputNodeId,
        profile: true,
        onProgress: reportProgress ? report : undefined,
        cache,
        worldTileCapture:water.worldTileCapture,
        vectorResolutionBoundaries: job.vectorResolutionBoundaries ?? null,
      };
      const evaluation = cancelSuperseded
        ? await evaluateGraphCooperatively(job.graph, options, { signal: controller.signal, yieldControl: yieldToMessages })
        : evaluateGraph(job.graph, options);
      const {result,executionOrder,profile}=evaluation;
      if (cancelSuperseded) {
        await yieldToMessages();
        if (controller.signal.aborted) break;
      }
      let pilot = null;
      if (job.key!=="settlement-status" && job.experimentalVectorPilot === true) {
        try {
          pilot = runVectorPilot({graph: job.graph, outputNodeId: job.outputNodeId}, {evaluatedResult: result});
        } catch (_) { /* Unsupported pilot: retain the normal evaluated result. */ }
      }
      results.push({ key: job.key, phase: job.phase,
        result: job.key==="settlement-status"?undefined:water.finish(evaluation,pilot ? unpackVectorPilot(pilot) : result),
        executionOrder, profile, experimentalVectorPilotUsed: !!pilot });
    } catch (error) {
      if (controller.signal.aborted) break;
      results.push({
        key: job.key,
        phase: job.phase,
        nodeId: error?.nodeId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
    cache.trim();
  }
  // Check again before cloning possibly very large heightfields to the UI.
  if (cancelSuperseded) await yieldToMessages();
  active = null;
  if (controller.signal.aborted) {
    self.postMessage({ id, cancelled: true, results: [] });
    return;
  }
  try {
    self.postMessage({ id, results: results.map((result) => ({ ...result, cacheDiagnostics: cache.stats() })) });
  } catch {
    self.postMessage({id, results:jobs.map(({key, phase}) => ({key, phase, error:'Could not return graph results.'}))});
  }
};
