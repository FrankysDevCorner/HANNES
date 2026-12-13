import { addWindowClose } from '../shared/dialogs/window-close.js';
let projectGeneration = 0;
let approvedGeneration = -1;
let pendingPermission = null;

export function resetScriptExecutionPermission() {
  projectGeneration += 1;
  approvedGeneration = -1;
  const pending = pendingPermission;
  pendingPermission = null;
  if (pending?.dialog.open) pending.dialog.close("project-changed");
}

export function requestScriptExecutionPermission() {
  const generation = projectGeneration;
  if (approvedGeneration === generation) return Promise.resolve(true);
  if (pendingPermission?.generation === generation) return pendingPermission.promise;
  if (typeof document === "undefined" || !document.body) return Promise.resolve(false);

  const dialog = document.createElement("dialog");
  dialog.className = "hannes-library-dialog script-execution-permission";
  dialog.setAttribute("aria-labelledby", "script-execution-title");

  const heading = document.createElement("header");
  const title = document.createElement("strong");
  title.id = "script-execution-title";
  title.textContent = "Run Script Nodes?";
  heading.append(title);

  const message = document.createElement("p");
  message.textContent = "This project contains Script Nodes that execute custom JavaScript in a worker. A worker is not a security sandbox and may access browser APIs such as network requests. Only run scripts from sources you trust.";

  const actions = document.createElement("footer");
  actions.className = "hannes-template-actions";
  const deny = document.createElement("button");
  deny.type = "button";
  deny.textContent = "Keep scripts disabled";
  const allow = document.createElement("button");
  allow.type = "button";
  allow.className = "hannes-action-primary";
  allow.textContent = "Run scripts for this project";
  actions.append(deny, allow);
  dialog.append(heading, message, actions);

  let resolvePermission;
  const promise = new Promise(resolve => { resolvePermission = resolve; });
  const record = { generation, dialog, promise };
  pendingPermission = record;
  dialog.addEventListener("close", () => {
    const allowed = dialog.returnValue === "allow" && projectGeneration === generation;
    if (allowed) approvedGeneration = generation;
    if (pendingPermission === record) pendingPermission = null;
    dialog.remove();
    resolvePermission(allowed);
  }, { once: true });
  deny.addEventListener("click", () => dialog.close("deny"));
  addWindowClose(heading, deny);

  allow.addEventListener("click", () => dialog.close("allow"));

  document.body.append(dialog);
  try {
    dialog.showModal();
    deny.focus();
  } catch {
    pendingPermission = null;
    dialog.remove();
    resolvePermission(false);
  }
  return promise;
}
