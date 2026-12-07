import { DiagnosticCache } from "./diagnostic-cache.js";
import { evaluateGraph } from "../../engine/core/graph.js";
import { runVectorPilot, unpackVectorPilot } from "../../engine/resolution/experimental-vector-pilot.js";

// One worker-local cache shared by all evaluation phases, across refreshes.
const cache = new DiagnosticCache();
self.onmessage = (event) => {
  const { id, jobs, cacheBudget } = event.data;
  if (Number.isSafeInteger(cacheBudget) && cacheBudget > 0) cache.setBudget(cacheBudget);
  const results = [];
  for (const job of jobs) {
    try {
      // Evaluate exactly once. The opt-in pilot validates and serializes the
      // already computed raster instead of recomputing the entire graph.
      const { result, executionOrder, profile } = evaluateGraph(job.graph, {
        outputNodeId: job.outputNodeId,
        profile: true,
        cache,
        vectorResolutionBoundaries: job.vectorResolutionBoundaries ?? null,
      });
      let pilot = null;
      if (job.experimentalVectorPilot === true) {
        try {
          pilot = runVectorPilot({graph: job.graph, outputNodeId: job.outputNodeId}, {evaluatedResult: result});
        } catch (_) { /* Unsupported pilot: retain the normal evaluated result. */ }
      }
      results.push({ key: job.key, phase: job.phase,
        result: pilot ? unpackVectorPilot(pilot) : result,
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
  self.postMessage({ id, results: results.map((result) => ({ ...result, cacheDiagnostics: cache.stats() })) });
};
