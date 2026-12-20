/** Status reflects the actual task reported by the worker, not a guessed percent. */
export function evaluationProgressMessage(job, index, total, node) {
  const phase = job?.phase?.replace(" (worker)", "") ?? "graph";
  // Temporary preview jobs end in a synthetic Output node. Do not imply
  // that the real 3D terrain output is being recalculated.
  const label = node?.id && job?.key !== "main" && node.id === job?.outputNodeId
    ? "Preparing result" : node?.label;
  return `Calculating ${phase}${total > 1 ? ` (${index + 1}/${total})` : ""}${label ? ` · ${label}` : ""}`;
}
