import { prepareWaterPreview } from "./previews/water-preview-data.js";
import { cancelSupersededEvaluations } from "./evaluation-preferences.js";
import { cacheBudgetBytes } from "./cache-budget.js";
import { evaluateScriptGraph } from "../../engine/script/script-graph-evaluation.js";
import { evaluateGraph } from "../../engine/core/graph.js";
import { expandGroups } from "../../engine/groups/groups.js";
import { evaluationCache, scheduler, editorState } from "../app/state.js";
import { requestScriptExecutionPermission, reachableScripts, scriptProjectSignal } from "./script-execution-permission.js";

function disableWorker() {
  editorState.workerAvailable = false;
  editorState.evaluationWorker?.terminate();
  editorState.evaluationWorker = null;
  scheduler.reset();
  const fallback = editorState.activeFallback;
  editorState.activeFallback = null;
  fallback?.();
}

function ensureWorker() {
  if (!editorState.evaluationWorker) {
    editorState.evaluationWorker = new Worker(
      new URL("./evaluation-worker.js", import.meta.url),
      {
        type: "module",
      },
    );
    editorState.evaluationWorker.onmessage = (event) => scheduler.receive(event.data);
    editorState.evaluationWorker.onerror = () => disableWorker();
    editorState.evaluationWorker.onmessageerror = () => disableWorker();
  }
}

// Keep the script batch under the regular scheduler, including its non-script
// siblings. A superseded task must resolve even when the scheduler drops it.
function requestScriptBatch(jobs, signal, onProgress) {
  return new Promise((resolve, reject) => {
    ensureWorker();
    const worker = editorState.evaluationWorker;
    let taskId;
    const finish = (results, error) => {
      signal.removeEventListener('abort', abort);
      if (editorState.activeFallback === failed) editorState.activeFallback = null;
      if (error) reject(error);
      else resolve(results);
    };
    const abort = () => {
      if (scheduler.running?.id === taskId) worker.postMessage({cancel:taskId});
      if (scheduler.pending?.id === taskId || scheduler.running?.id === taskId) scheduler.cancel();
      finish([]);
    };
    // Never auto-replay a script if the graph worker failed during execution.
    const failed = () => finish(null, Error("Script graph worker failed."));
    editorState.activeFallback = failed;
    signal.addEventListener('abort', abort, {once:true});
    taskId = scheduler.request({jobs, cacheBudget:cacheBudgetBytes(), cancelSuperseded:cancelSupersededEvaluations(), reportProgress:!!onProgress}, results => finish(results), onProgress);
  });
}

// Explicit experimental opt-in; no change to normal editor evaluations.
// URL flag is intentionally session-local and does not alter saved projects.
export function vectorPilotOptIn() {
  return typeof location !== "undefined" && new URLSearchParams(location.search).get("hannesVectorPilot") === "1";
}

// Restrict script detection to the dependencies of the requested output.
// Disconnected experimental nodes must not hijack unrelated previews.
export function jobUsesScript(job, groups = editorState.groups) {
  // Group instances hide their internal operations until expanded.
  const graph = (job.expanded ? job.graph : expandGroups(job.graph, groups));
  if (!graph?.nodes || !graph?.connections || !job.outputNodeId) return false;
  return reachableScripts(graph, [job.outputNodeId]).length > 0;
}

let activeScriptController = null;

export function cancelScriptEvaluation() {
  activeScriptController?.abort();
}
export function dispatchEvaluation(jobs, callback, onProgress) {
  cancelScriptEvaluation();
  activeScriptController = null;
  const scriptJobs = jobs.filter(job => jobUsesScript(job));
  if (scriptJobs.length) {
    const id = ++editorState.evaluationRequestId;
    scheduler.cancel();
    const controller = new AbortController();
    activeScriptController = controller;
    const session = scriptProjectSignal();
    const abort = () => controller.abort();
    session.addEventListener('abort', abort, {once:true});
    const current = () => id === editorState.evaluationRequestId && !controller.signal.aborted;
    (async () => {
      // Authorize and evaluate the same private snapshot, including group expansion.
      const snapshots = new Map(scriptJobs.map(job => [job, {
        graph: structuredClone(job.expanded ? job.graph : expandGroups(job.graph, editorState.groups)),
        target: job.outputNodeId,
      }]));
      const nodes = [...snapshots.values()].flatMap(({graph, target}) => reachableScripts(graph, [target]));
      const approved = await requestScriptExecutionPermission(nodes, controller.signal);
      if (!current()) return;
      if (editorState.workerAvailable) {
        const batch = jobs.map(job => {
          const snapshot = snapshots.get(job);
          const base = {key:job.key, phase:job.phase};
          if (snapshot && !approved) return {...base, denied:true};
          return {
            ...base, runApprovedScript:!!snapshot,
            graph:snapshot?.graph ?? (job.expanded ? job.graph : expandGroups(job.graph, editorState.groups)),
            outputNodeId:snapshot?.target ?? job.outputNodeId,
            vectorResolutionBoundaries:job.vectorResolutionBoundaries,
          };
        });
        const results = await requestScriptBatch(batch, controller.signal, progress => { if (current()) onProgress?.(progress); });
        if (current()) callback(results, true);
        return;
      }
      const results = await Promise.all(jobs.map(async job => {
        const requiresScript = scriptJobs.includes(job);
        if (requiresScript && !approved)
          return {key:job.key, phase:job.phase, error:"Script execution was not approved."};
        try {
          const graph = snapshots.get(job)?.graph ?? (job.expanded ? job.graph : expandGroups(job.graph, editorState.groups));
          const water=prepareWaterPreview(graph,job);
          const evaluation = requiresScript
            ? await evaluateScriptGraph(graph, {signal:controller.signal, outputNodeId:snapshots.get(job).target, profile:true,worldTileCapture:water.worldTileCapture})
            : evaluateGraph(graph, {outputNodeId:job.outputNodeId, profile:true,worldTileCapture:water.worldTileCapture});
          evaluation.result=water.finish(evaluation);
          if (requiresScript) {
            // The final graph profile does not include execution time spent
            // inside precomputed scripts; expose it for readouts only.
            const {profile:resolutionProfile,...result}=evaluation;
            return {key:job.key,phase:job.phase,...result,resolutionProfile};
          }
          return {key:job.key, phase:job.phase, ...evaluation};
        } catch(error) {
          return {key:job.key, phase:job.phase, nodeId:error?.nodeId, error:error?.message || String(error)};
        }
      }));
      if (current()) callback(results, false);
    })().catch(error => {
      if (current()) callback(jobs.map(job => ({key:job.key, phase:job.phase, error:error?.message || String(error)})), false);
    }).finally(() => {
      session.removeEventListener('abort', abort);
      if (activeScriptController === controller) activeScriptController = null;
    });
    return;
  }

  const id = ++editorState.evaluationRequestId;
  const current = () => id === editorState.evaluationRequestId;
  const fallback = () => {
    if (!current()) return;
    evaluationCache.setBudget(cacheBudgetBytes());
    const results = [];
    for (const job of jobs) {
      try {
        const graph=job.expanded?job.graph:expandGroups(job.graph,editorState.groups);
        const water=prepareWaterPreview(graph,job);
        const evaluation=evaluateGraph(graph,{
          outputNodeId:job.outputNodeId,profile:true,cache:evaluationCache,
          vectorResolutionBoundaries:job.vectorResolutionBoundaries??null,worldTileCapture:water.worldTileCapture
        });
        results.push({key:job.key,phase:job.phase,...evaluation,result:water.finish(evaluation)});
      } catch (error) {
        results.push({ key: job.key, phase: job.phase, error: error.message, nodeId: error?.nodeId });
      }
    }
    evaluationCache.trim();
    for (const result of results) result.cacheDiagnostics = evaluationCache.stats();
    if (current()) callback(results, false);
  };
  if (!editorState.workerAvailable) {
    fallback();
    return;
  }
  try {
    ensureWorker();
    editorState.activeFallback = fallback;
    scheduler.request(
      { reportProgress: !!onProgress, cacheBudget: cacheBudgetBytes(), cancelSuperseded: cancelSupersededEvaluations(), jobs: jobs.map((job) => ({ ...job, runApprovedScript:false, denied:false, experimentalVectorPilot: vectorPilotOptIn(), graph: (job.expanded ? job.graph : expandGroups(job.graph, editorState.groups)) })) },
      (results) => {
        if (current()) {
          editorState.activeFallback = null;
          callback(results, true);
        }
      },
      progress => { if (current()) onProgress?.(progress); },
    );
  } catch (error) {
    disableWorker();
  }
}
