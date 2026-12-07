import { cacheBudgetBytes } from "./cache-budget.js";
import { evaluateGraph } from "../../engine/core/graph.js";
import { expandGroups } from "../../engine/groups/groups.js";
import { evaluationCache, editorState } from "../app/state.js";

export function runGraph(g, options = {}) {
  evaluationCache.setBudget(cacheBudgetBytes());
  const result = evaluateGraph(expandGroups(g, editorState.groups), {
    ...options,
    profile: options.profile === true || editorState.evaluationTrace !== null,
    cache: evaluationCache,
  });
  if (editorState.evaluationTrace && result.profile)
    editorState.evaluationTrace.push({
      phase: editorState.evaluationPhase,
      profile: result.profile,
    });
  evaluationCache.trim();
  return result;
}
