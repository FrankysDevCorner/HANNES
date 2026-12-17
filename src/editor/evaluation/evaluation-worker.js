import { evaluateScriptGraph } from "../../engine/script/script-graph-evaluation.js";
import { DiagnosticCache } from "./diagnostic-cache.js";
import { evaluateGraph } from "../../engine/core/graph.js";
import { runVectorPilot, unpackVectorPilot } from "../../engine/resolution/experimental-vector-pilot.js";

// One worker-local cache shared by all evaluation phases, across refreshes.
const cache = new DiagnosticCache();
let active;
self.onmessage = async (event) => {
  if (event.data.cancel !== undefined) {
    if (active?.id === event.data.cancel) active.controller.abort();
    return;
  }
  const { id, jobs, cacheBudget } = event.data;
  if (Number.isSafeInteger(cacheBudget) && cacheBudget > 0) cache.setBudget(cacheBudget);
  const controller = new AbortController();
  active = {id, controller};
  const results = [];
  for (const job of jobs) {
    if (controller.signal.aborted) break;
    try {
      if (job.denied) throw Error('Script execution was not approved.');
      if (job.runApprovedScript) {
        const { result, executionOrder, profile } = await evaluateScriptGraph(job.graph, {
          outputNodeId:job.outputNodeId, signal:controller.signal, cache, profile:true,
        });
        results.push({key:job.key, phase:job.phase, result:job.key==="settlement-status"?undefined:result, executionOrder, resolutionProfile:profile});
        cache.trim();
        continue;
      }
      // Evaluate exactly once. The opt-in pilot validates and serializes the
      // already computed raster instead of recomputing the entire graph.
      const { result, executionOrder, profile } = evaluateGraph(job.graph, {
        outputNodeId: job.outputNodeId,
        profile: true,
        cache,
        vectorResolutionBoundaries: job.vectorResolutionBoundaries ?? null,
      });
      let pilot = null;
      if (job.key!=="settlement-status" && job.experimentalVectorPilot === true) {
        try {
          pilot = runVectorPilot({graph: job.graph, outputNodeId: job.outputNodeId}, {evaluatedResult: result});
        } catch (_) { /* Unsupported pilot: retain the normal evaluated result. */ }
      }
      results.push({ key: job.key, phase: job.phase,
        result: job.key==="settlement-status"?undefined:pilot ? unpackVectorPilot(pilot) : result,
        executionOrder, profile, experimentalVectorPilotUsed: !!pilot });
    } catch (error) {
      results.push({
        key: job.key,
        phase: job.phase,
        nodeId: error?.nodeId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
    cache.trim();
  }
  active = null;
  try {
    self.postMessage({ id, results: results.map((result) => ({ ...result, cacheDiagnostics: cache.stats() })) });
  } catch {
    self.postMessage({id, results:jobs.map(({key, phase}) => ({key, phase, error:'Could not return graph results.'}))});
  }
};
