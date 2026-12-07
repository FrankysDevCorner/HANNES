/** Resolve the root project workspace independently of the graph currently being edited. */
export function projectSaveState({ activeGroupId, rootState, currentWorkspace }) {
  if (!activeGroupId) return currentWorkspace;
  if (
    !rootState ||
    !(rootState.positions instanceof Map) ||
    !(rootState.previews instanceof Set) ||
    !rootState.viewport
  )
    throw new Error("Main graph workspace is unavailable; cannot save the complete project.");
  return rootState;
}
