/** Game catalog visibility is derived from installation and project settings.
 * It never changes node graph data or engine execution. */
export const GAME_NODES_CHANGED = "hannes:game-nodes-visibility-changed";
export function createGameNodePreferences() {
  let installed = false, enabled = true;
  return {
    visible: () => installed && enabled,
    installed: () => installed,
    enabled: () => enabled,
    setInstalled(value) { installed=Boolean(value); },
    setVisible(value) { enabled=Boolean(value); }
  };
}
export const gameNodePreferences = createGameNodePreferences();
export function showInNodeCatalog(definition, showGameNodes = gameNodePreferences.visible()) {
  return showGameNodes || definition.gameOnly !== true;
}
export function setGameProjectEnabled(value) {
  gameNodePreferences.setVisible(value);
  document.dispatchEvent(new Event(GAME_NODES_CHANGED));
}
