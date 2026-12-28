/** Graph status display, independent of graph evaluation and mutations. */
import { $ } from "./state.js";
import { showWindowFeedback } from "../shared/dialogs/window-stack.js";

export function setMessage(message, error = false, nodeId = null, warning = false) {
  const status = $("graph-status");
  const text = String(message ?? "");
  const busy = /^(Calculating|Exporting)\b|^(Preparing|Evaluating).*?(export|bundle|tiles|package)|^Play World —|^Connecting to local HANNES Game/i.test(text);
  status.textContent = text;
  status.title = text;
  status.classList.toggle("error", error);
  status.classList.toggle("warning", !error && warning);
  status.classList.toggle("ready", !error && /^Ready\b/.test(text));
  status.classList.toggle("hannes-local-busy", !error && busy);
  // UI-only notifications: never affect graph evaluation or project state.
  if (error) showWindowFeedback(text, true);
  const action = error ? "error" : /^(Exported|Downloaded|Saved .*export)/i.test(text) ? "export" : /^(Aligned|Distributed|Auto arranged) /i.test(text) ? "align" : text === "Undo complete." ? "undo" : null;
  if (action) document.dispatchEvent(new CustomEvent("hannes:mascot-action", { detail: { action, message: text, nodeId } }));
}
