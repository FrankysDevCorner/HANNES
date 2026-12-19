/** Graph status display, independent of graph evaluation and mutations. */
import { $ } from "./state.js";
import { showWindowFeedback } from "../shared/dialogs/window-stack.js";

export function setMessage(message, error = false, nodeId = null) {
  $("graph-status").textContent = message;
  $("graph-status").classList.toggle("error", error);
  // UI-only notifications: never affect graph evaluation or project state.
  const text = String(message ?? "");
  if (error) showWindowFeedback(text, true);
  $("graph-status").classList.toggle("hannes-local-busy", !error && /^(Preparing|Evaluating).*?(export|bundle|tiles|package)/i.test(text));
  const action = error ? "error" : /^(Exported|Downloaded|Saved .*export)/i.test(text) ? "export" : /^(Aligned|Distributed|Auto arranged) /i.test(text) ? "align" : text === "Undo complete." ? "undo" : null;
  if (action) document.dispatchEvent(new CustomEvent("hannes:mascot-action", { detail: { action, message: text, nodeId } }));
}
