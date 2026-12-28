// @ts-check
/** The single route for changing the open project.
 *
 * It records one undo step, rolls a failed change back, redraws and
 * recalculates. Callers only describe the change:
 *
 *   changeProject(() => { node.parameters.layers = next; });
 *
 * See "Changing the project" in docs/development/ARCHITECTURE.md.
 */
import { setMessage } from "../app/status-message.js";
import { evaluate, refreshGraphView } from "../evaluation/evaluate.js";
import { render } from "../graph/node-view.js";
import { commitGroupEdit } from "../groups/boundary/edit-transaction.js";
import { visibleGraph } from "../groups/group-navigation.js";
import { captureHistory, commitHistory } from "./history-controller.js";
import { graphRollback } from "./graph-rollback.js";

/**
 * @param {() => void} change Synchronous change to the visible graph.
 * @param {object} [options]
 * @param {"terrain" | "labels"} [options.update] "terrain" (default) validates
 *   edits inside a group and recalculates. "labels" is for names and other
 *   metadata that cannot affect the terrain.
 * @param {boolean} [options.redraw] Redraw the graph, needed when ports,
 *   connections or visible labels change.
 * @returns {boolean} false if the change was rejected and rolled back.
 */
export function changeProject(change, { update = "terrain", redraw = false } = {}) {
  const rollback = graphRollback(visibleGraph());
  try {
    if (update === "terrain") {
      // Reports its own message when a group edit is invalid.
      if (/** @type {unknown} */ (commitGroupEdit(change)) === false) {
        rollback();
        return false;
      }
    } else {
      const before = captureHistory();
      change();
      commitHistory(before);
    }
  } catch (error) {
    rollback();
    setMessage(`Change rejected: ${error instanceof Error ? error.message : error}`, true);
    return false;
  }
  if (redraw) render();
  if (update === "terrain") evaluate();
  else refreshGraphView("labels");
  return true;
}
