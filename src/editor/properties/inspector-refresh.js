/** Narrow refresh bridge: editor dialogs do not import the Properties renderer. */
let refreshHandler = null;

export function registerInspectorRefresh(handler) {
  if (typeof handler !== "function") throw new TypeError("Inspector refresh handler must be a function");
  refreshHandler = handler;
}

export function refreshInspector(nodeId, pane) {
  if (refreshHandler && pane) refreshHandler(nodeId, pane);
}
