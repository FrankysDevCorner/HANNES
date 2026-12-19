import { bindWindowStack, hasBlockingWindow, commitActiveField, showWindowFeedback } from '../../shared/dialogs/window-stack.js';
/** Undo/redo buttons and keyboard shortcuts. */
import { editorShortcut, graphShortcutBlocked } from "../../graph/shortcuts.js";
import { historyStep } from "../../project/history-controller.js";
import { $ } from "../state.js";
import { setMessage } from "../status-message.js";

export function bindHistoryAndShortcuts() {
  bindWindowStack();
  document.addEventListener("keydown", event => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey ||
        event.key.toLowerCase() !== "s" || event.isComposing ||
        document.getElementById("hannes-startup")?.getClientRects().length) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    // Do not save an outdated project while a draft is waiting for Apply.
    if (event.repeat) return;
    if (hasBlockingWindow()) {
      showWindowFeedback('Finish or close this window before saving the project.');
      return;
    }
    const field = document.activeElement;
    if (!commitActiveField({validate:true})) {
      setMessage("Enter a valid value before saving the project.", true);
      return;
    }
    $("save-project").click();
    // Keep the keyboard workflow in the same field if it survived the commit.
    if (field?.isConnected && field.matches('input,textarea,select,[contenteditable=true]')) field.focus({preventScroll:true});
  }, true);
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
