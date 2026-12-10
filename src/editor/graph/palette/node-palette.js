import { fillNodeCategories, FAVORITES_KEY } from "./node-catalog.js";
import { openLibrary } from "../../library/dialogs/library-dialog.js";
import { $, defs, stage, editorState } from "../../app/state.js";

export function bindNodePalette(closeContextMenu) {
  let favoriteTypes = new Set();
  try {
    const stored = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
    if (Array.isArray(stored)) favoriteTypes = new Set(stored.filter((type) => defs.has(type) || (typeof type === "string" && type.startsWith("custom:"))));
  } catch {}
  function toggleFavorite(type) {
    if (favoriteTypes.has(type)) favoriteTypes.delete(type);
    else favoriteTypes.add(type);
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favoriteTypes]));
    } catch {}
    refreshPalette();
  }
  const centerInsertion = () => ({
    x: Math.max(
      0,
      (stage.clientWidth / 2 - editorState.viewport.x) / editorState.viewport.zoom - 115,
    ),
    y: Math.max(
      0,
      (stage.clientHeight / 2 - editorState.viewport.y) / editorState.viewport.zoom - 50,
    ),
  });
  const search = $("node-palette-search");
  const refreshPalette = () => fillNodeCategories(
    $("node-palette-categories"), search.value, centerInsertion,
    { favoriteTypes, toggleFavorite, closeContextMenu },
  );
  search.addEventListener("input", refreshPalette);
  document.addEventListener("terraforge:library-changed", refreshPalette);

  const rail = $("editor-library-rail");
  const collapseRail = $("collapse-library-rail");
  const railKey = "terraforge-library-rail-collapsed";
  try {
    rail.classList.toggle("collapsed", localStorage.getItem(railKey) === "true");
  } catch {}
  function syncRail() {
    const collapsed = rail.classList.contains("collapsed");
    collapseRail.title = collapsed ? "Expand node palette" : "Collapse node palette";
    collapseRail.setAttribute("aria-label", collapseRail.title);
    collapseRail.setAttribute("aria-expanded", String(!rail.classList.contains("collapsed")));
    $("toggle-node-palette").setAttribute("aria-expanded", String(!$("tf-library-modal").hidden));
  }
  syncRail();
  collapseRail.onclick = () => {
    rail.classList.toggle("collapsed");
    syncRail();
    try {
      localStorage.setItem(railKey, String(rail.classList.contains("collapsed")));
    } catch {}
  };
  // Toolbar Library opens the dedicated searchable template/custom-node dialog.
  $("toggle-node-palette").onclick = openLibrary;
  refreshPalette();
}
