/** Undo/redo buttons and keyboard shortcuts. */
import { editorShortcut, graphShortcutBlocked } from "../../graph/shortcuts.js";
import { historyStep } from "../../project/history-controller.js";
import { $ } from "../state.js";

export function bindHistoryAndShortcuts() {
  document.addEventListener("keydown", editorShortcut);
  $("undo-action").onclick = () => historyStep("undo");
  $("redo-action").onclick = () => historyStep("redo");
  document.addEventListener("keydown", (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    if (graphShortcutBlocked(event)) return;
    const key = event.key.toLowerCase();
    if (key === "z") {
      event.preventDefault();
      historyStep(event.shiftKey ? "redo" : "undo");
    } else if (key === "y") {
      event.preventDefault();
      historyStep("redo");
    }
  });
}
