import { cacheBudgetBytes } from "./cache-budget.js";
import { evaluateScriptGraph } from "../../engine/script/script-graph-evaluation.js";
import { evaluateGraph } from "../../engine/core/graph.js";
import { expandGroups } from "../../engine/groups/groups.js";
import { evaluationCache, scheduler, editorState } from "../app/state.js";
import { requestScriptExecutionPermission } from "./script-execution-permission.js";

function disableWorker() {
  editorState.workerAvailable = false;
  editorState.evaluationWorker?.terminate();
  editorState.evaluationWorker = null;
  scheduler.reset();
  const fallback = editorState.activeFallback;
  editorState.activeFallback = null;
  fallback?.();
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
  const byId = new Map(graph.nodes.map(node => [node.id, node]));
  const pending = [job.outputNodeId];
  const visited = new Set();
  while (pending.length) {
    const id = pending.pop();
    if (visited.has(id)) continue;
    visited.add(id);
    if (byId.get(id)?.type === 'script-heightmap') return true;
    for (const connection of graph.connections) {
      if (connection.to?.node === id) pending.push(connection.from?.node);
    }
  }
  return false;
}

let activeScriptController = null;

export function cancelScriptEvaluation() {
  activeScriptController?.abort();
}
export function dispatchEvaluation(jobs, callback) {
  cancelScriptEvaluation();
  activeScriptController = null;
  const scriptJobs = jobs.filter(job => jobUsesScript(job));
  if (scriptJobs.length) {
    const id = ++editorState.evaluationRequestId;
    scheduler.cancel();
    const controller = new AbortController();
    activeScriptController = controller;
    const current = () => id === editorState.evaluationRequestId && !controller.signal.aborted;
    (async () => {
      const approved = await requestScriptExecutionPermission();
      if (!current()) return;
      const results = await Promise.all(jobs.map(async job => {
        const requiresScript = scriptJobs.includes(job);
        if (requiresScript && !approved)
          return {key:job.key, phase:job.phase, error:"Script execution was not approved."};
        try {
          const graph = (job.expanded ? job.graph : expandGroups(job.graph, editorState.groups));
          const evaluation = requiresScript
            ? await evaluateScriptGraph(graph, {signal:controller.signal, outputNodeId:job.outputNodeId})
            : evaluateGraph(graph, {outputNodeId:job.outputNodeId, profile:true});
          return {key:job.key, phase:job.phase, ...evaluation};
        } catch(error) {
          return {key:job.key, phase:job.phase, nodeId:error?.nodeId, error:error?.message || String(error)};
        }
      }));
      if (current()) callback(results, false);
    })().catch(error => {
      if (current()) callback(jobs.map(job => ({key:job.key, phase:job.phase, error:error?.message || String(error)})), false);
    }).finally(() => {if (activeScriptController === controller) activeScriptController = null;});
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
        results.push({
          key: job.key,
          phase: job.phase,
          ...evaluateGraph((job.expanded ? job.graph : expandGroups(job.graph, editorState.groups)), {
            outputNodeId: job.outputNodeId,
            profile: true,
            cache: evaluationCache,
            vectorResolutionBoundaries: job.vectorResolutionBoundaries ?? null,
          }),
        });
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
    editorState.activeFallback = fallback;
    scheduler.request(
      { cacheBudget: cacheBudgetBytes(), jobs: jobs.map((job) => ({ ...job, experimentalVectorPilot: vectorPilotOptIn(), graph: (job.expanded ? job.graph : expandGroups(job.graph, editorState.groups)) })) },
      (results) => {
        if (current()) {
          editorState.activeFallback = null;
          callback(results, true);
        }
      },
    );
  } catch (error) {
    disableWorker();
  }
}
