import { readSetting } from "../../../shared/storage-migration.js";
import { GAME_NODES_CHANGED } from "./game-node-preferences.js";
import { fillNodeCategories, FAVORITES_KEY } from "./node-catalog.js";
import { openLibrary } from "../../library/dialogs/library-dialog.js";
import { $, defs, stage, editorState } from "../../app/state.js";

export function bindNodePalette(closeContextMenu) {
  let favoriteTypes = new Set();
  try {
    const stored = JSON.parse(readSetting(localStorage, FAVORITES_KEY) || "[]");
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
  search.addEventListener("input", () => {
    refreshPalette();
    $("node-palette").scrollTop = 0;
  });
  search.addEventListener("keydown", event => {
    if (event.isComposing || event.repeat) return;
    if (event.key === "Escape" && !search.value) {
      event.preventDefault();
      event.stopPropagation();
      search.blur();
      return;
    }
    if (!search.value.trim() && event.key !== "Escape") return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      search.value = "";
      search.dispatchEvent(new Event("input"));
    } else if (event.key === "Enter" || event.key === "ArrowDown") {
      const first = $("node-palette-categories").querySelector(".node-search-results button");
      if (!first) return;
      event.preventDefault();
      if (event.key === "Enter") first.click();
      else first.focus();
    }
  });
  document.addEventListener("hannes:library-changed", refreshPalette);
  document.addEventListener(GAME_NODES_CHANGED, refreshPalette);

  document.addEventListener("hannes:node-created", event => {
    const type = event.detail.type;
    if (!defs.has(type)) return;
    try {
      const old = JSON.parse(localStorage.getItem("hannes-recent") || "[]");
      const next = new Set([type, ...(Array.isArray(old) ? old : [])]);
      localStorage.setItem("hannes-recent", JSON.stringify([...next].slice(0,8)));
    } catch { return; }
    if (!search.value.trim()) refreshPalette();
  });
  const rail = $("editor-library-rail");
  const collapseRail = $("collapse-library-rail");
  const railKey = "hannes-library-rail-collapsed";
  try {
    rail.classList.toggle("collapsed", readSetting(localStorage, railKey) === "true");
  } catch {}
  function syncRail() {
    const collapsed = rail.classList.contains("collapsed");
    collapseRail.title = collapsed ? "Expand node palette" : "Collapse node palette";
    collapseRail.setAttribute("aria-label", collapseRail.title);
    collapseRail.setAttribute("aria-expanded", String(!rail.classList.contains("collapsed")));
    $("toggle-node-palette").setAttribute("aria-expanded", String(!$("hannes-library-modal").hidden));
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
