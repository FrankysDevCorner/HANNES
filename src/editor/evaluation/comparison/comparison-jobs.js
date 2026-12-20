import { $, compareChoice } from "../../app/state.js";
import { isBoundaryId, nodeDefinition } from "../../graph/node-metadata.js";
import { visibleGraph } from "../../groups/group-navigation.js";

export function displayNodeTitle(node, fallback) {
  return node?.title?.trim() || fallback || node?.type || "Unknown node";
}

export function comparisonJobs(enabled = true) {
  const nodes = visibleGraph().nodes.filter((node) => {
    if (isBoundaryId(node.id)) return false;
    const def = nodeDefinition(node);
    return def?.outputs?.some((port) => port.type === "heightmap");
  });
  for (const side of ["before", "after"]) {
    const select = $(`compare-${side}`),
      prior = compareChoice[side];
    select.replaceChildren();
    const empty = document.createElement("option");
    empty.value = "";
    empty.textContent = "Choose node";
    select.append(empty);
    for (const node of nodes) {
      const option = document.createElement("option");
      option.value = node.id;
      option.textContent = displayNodeTitle(node, nodeDefinition(node)?.label);
      select.append(option);
    }
    if (nodes.some((node) => node.id === prior)) select.value = prior;
    else if (side === "after" && nodes.length) select.value = nodes.at(-1).id;
    else if (side === "before" && nodes.length) select.value = nodes[0].id;
    compareChoice[side] = select.value;
  }
  const jobs = [],
    errors = {};
  if (!enabled) return {jobs,errors};
  for (const side of ["before", "after"]) {
    const id = compareChoice[side];
    if (!id) {
      errors[side] = { error: "Choose a node" };
      continue;
    }
    const node = nodes.find((n) => n.id === id);
    const port = nodeDefinition(node).outputs.find((p) => p.type === "heightmap").id;
    const syntheticId = "__compare_output__";
    if (visibleGraph().nodes.some((n) => n.id === syntheticId)) {
      errors[side] = { error: "Reserved node ID" };
      continue;
    }
    jobs.push({
      key: `compare:${side}`,
      phase: "Before/After",
      outputNodeId: syntheticId,
      graph: {
        nodes: [...visibleGraph().nodes, { id: syntheticId, type: "output", parameters: {} }],
        connections: [
          ...visibleGraph().connections,
          { from: { node: id, output: port }, to: { node: syntheticId, input: "heightmap" } },
        ],
      },
    });
  }
  return { jobs, errors };
}
