import { recordEvaluation } from "./task-monitor.js";
import { expandGroups } from "../../../engine/groups/groups.js";
import { editorState } from "../../app/state.js";
import { nodeDefinition } from "../../graph/node-metadata.js";
import { displayNodeTitle } from "../comparison/comparison-jobs.js";

export function showPerformance(trace, diagnostics = null, source = "worker", insights = null) {
  try {
  const expanded = expandGroups(editorState.graph, editorState.groups).nodes;
  const namedNodes = new Map(expanded.map((node) => [node.id, node]));
  recordEvaluation({insights, diagnostics, source, rows: (trace ?? []).flatMap(({phase, profile}) => profile.timings.map(row => {
    const namedNode = namedNodes.get(row.id);
    const nodeLabel = namedNode ? nodeDefinition(namedNode)?.label : row.type;
    return {phase, id:row.id, name:displayNodeTitle(namedNode, nodeLabel), type:row.type, durationMs:row.durationMs, cached:row.cached};
  })) });
  } catch (error) { console.warn("Performance telemetry unavailable", error); }

}
