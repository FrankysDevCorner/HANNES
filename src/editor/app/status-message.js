/** Graph status display, independent of graph evaluation and mutations. */
import { $ } from "./state.js";

export function setMessage(message, error = false, nodeId = null) {
  $("graph-status").textContent = message;
  $("graph-status").classList.toggle("error", error);
  // UI-only notifications: never affect graph evaluation or project state.
  const text = String(message ?? "");
  $("graph-status").classList.toggle("tf-local-busy", !error && /^(Preparing|Evaluating).*?(export|bundle|tiles|package)/i.test(text));
  const action = error ? "error" : /^(Exported|Downloaded|Saved .*export)/i.test(text) ? "export" : /^(Aligned|Distributed|Auto arranged) /i.test(text) ? "align" : text === "Undo complete." ? "undo" : null;
  if (action) document.dispatchEvent(new CustomEvent("terraforge:mascot-action", { detail: { action, message: text, nodeId } }));
}
