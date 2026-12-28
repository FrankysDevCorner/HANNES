import { gameNodePreferences, showInNodeCatalog } from "./game-node-preferences.js";
import { isNodeAllowed } from "../node-scope.js";
import { accentForCategory, categoryForOperation, preferredCategoryOrder } from "../node-categories.js";
import { createNode } from "../model.js";
import { sortNodeDefinitions } from "../node-sorting.js";
import { paletteInsertion } from "../palette-placement.js";
import { visibleGraph } from "../../groups/group-navigation.js";
import { insertLibraryEntry } from "../../library/dialogs/library-dialog.js";
import { customNodeCategory, customNodeVisible } from "../../library/library.js";
import { defs, stage, editorState, positions } from "../../app/state.js";

const categoryFor = categoryForOperation;
// Retired from new workflows; retained in engine for existing saved projects.
// Keep the early PBR-only node executable for saved prototype graphs, but
// direct new workflows through the unified Height Material Layers node.
const retiredNodeTypes = new Set(["biome-material-blend", "pbr-material-layers", "material-blend"]);
export const availableDefinitions = () => {
  const showGameNodes = gameNodePreferences.visible();
  return [...defs.values()].filter(def => !retiredNodeTypes.has(def.type) &&
    isNodeAllowed(def.type, editorState.activeGroupId) && showInNodeCatalog(def, showGameNodes));
};
export const FAVORITES_KEY = "hannes-node-favorites-v1";
// Custom favorites use the immutable saved group snapshot, not its display name/category.
const customFavoriteKey = (entry) => {
  const source = JSON.stringify([entry.rootGroupId, entry.groups]);
  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `custom:${(hash >>> 0).toString(16)}`;
};

export function fillNodeCategories(container, query, at, { favoriteTypes, toggleFavorite, closeContextMenu }) {
  const previous = new Map(
    [...container.querySelectorAll("details.node-category")].map((section) => [
      section.dataset.category,
      section.open,
    ]),
  );
  if (previous.size) {
    container.dataset.category = [...previous].find(([, open]) => open)?.[0] ?? "";
  }
  const previouslyOpen = container.dataset.category ?? "";
  container.replaceChildren();
  const term = query.trim().toLowerCase();
  const words = term.split(/[-\s]+/);
  const includesAll = fields => {
    const text = fields.join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  };
  const results = [];
  const matches = sortNodeDefinitions(availableDefinitions())
    .filter((def) => def.type !== "seamless-terrain-output")
    .filter(def => includesAll([def.label, def.type, def.description, categoryFor(def)]));
  const customMatches = editorState.libraryEntries
    .filter(customNodeVisible)
    .filter(entry => includesAll([entry.name, entry.description, customNodeCategory(entry)]));
  const categoryOrder = [
    ...new Set([...preferredCategoryOrder, ...[...defs.values()].map(categoryFor)]),
  ];
  let recent = [];
  try {
    const saved = JSON.parse(localStorage.getItem("hannes-recent") || "[]");
    if (Array.isArray(saved)) recent = [...new Set(saved)].slice(0,8).map(type => matches.find(d => d.type === type)).filter(Boolean);
  } catch {}
  const categories = [
    ...(!term && recent.length ? ["Recent"] : []),
    ...(matches.some((def) => favoriteTypes.has(def.type)) || customMatches.some((entry) => favoriteTypes.has(customFavoriteKey(entry))) ? ["Favorites"] : []),
    ...new Set([...categoryOrder, ...customMatches.map(customNodeCategory)]),
  ];
  for (const category of categories) {
    if (term && category === "Favorites") continue;
    const entries = category === "Recent" ? recent : matches.filter((def) =>
      category === "Favorites" ? favoriteTypes.has(def.type) : categoryFor(def) === category,
    );
    const customEntries = category === "Recent" ? [] : customMatches.filter((entry) => category === "Favorites" ? favoriteTypes.has(customFavoriteKey(entry)) : customNodeCategory(entry) === category);
    if (!entries.length && !customEntries.length) continue;
    const section = document.createElement("details");
    section.className = "node-category";
    section.style.setProperty("--node-category-accent", accentForCategory(category));
    section.dataset.category = category;
    section.open = category === previouslyOpen;
    section.addEventListener("toggle", () => {
      if (!section.open) return;
      for (const other of container.querySelectorAll("details.node-category")) {
        if (other !== section && other.open) other.open = false;
      }
    });
    const summary = document.createElement("summary");
    summary.textContent = `${category} (${entries.length + customEntries.length})`;
    section.append(summary);
    const items = document.createElement("div");
    items.className = "node-category-items";
    for (const def of entries) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = def.label;
      button.title = def.description || def.type;
      button.onclick = () => {
        const base = at();
        const zoom = editorState.viewport.zoom;
        const p = paletteInsertion(
          base,
          visibleGraph().nodes.map((node) => positions.get(node.id)).filter(Boolean),
          {
            width: stage.clientWidth / zoom,
            height: stage.clientHeight / zoom,
          },
        );
        createNode(def.type, p.x, p.y);
        closeContextMenu();
      };
      const item = document.createElement("div");
      item.className = "node-palette-item";
      const star = document.createElement("button");
      star.type = "button";
      star.className = "node-favorite-toggle";
      star.textContent = favoriteTypes.has(def.type) ? "★" : "☆";
      star.title = favoriteTypes.has(def.type)
        ? `Remove ${def.label} from favorites`
        : `Favorite ${def.label}`;
      star.setAttribute("aria-label", star.title);
      star.setAttribute("aria-pressed", String(favoriteTypes.has(def.type)));
      star.onclick = () => toggleFavorite(def.type);
      item.append(button, star);
      items.append(item);
    }
    for (const entry of customEntries) {
      const item = document.createElement("div");
      item.className = "node-palette-item";
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = entry.name;
      button.title = entry.description || "Custom node group";
      button.onclick = () => {
        insertLibraryEntry(entry, "group");
        closeContextMenu();
      };
      const star = document.createElement("button");
      const key = customFavoriteKey(entry);
      star.type = "button";
      star.className = "node-favorite-toggle";
      star.textContent = favoriteTypes.has(key) ? "★" : "☆";
      star.title = favoriteTypes.has(key) ? `Remove ${entry.name} from favorites` : `Favorite ${entry.name}`;
      star.setAttribute("aria-label", star.title);
      star.setAttribute("aria-pressed", String(favoriteTypes.has(key)));
      star.onclick = () => toggleFavorite(key);
      item.append(button, star);
      items.append(item);
    }
    if (term) {
      for (const item of items.children) {
        const name = item.firstElementChild.textContent.toLowerCase();
        const rank = name === term ? 0 : name.startsWith(term) ? 1 :
          words.every(word => name.includes(word)) ? 2 : 3;
        const tag = document.createElement("small");
        tag.textContent = category;
        item.firstElementChild.append(tag);
        item.style.setProperty("--accent", accentForCategory(category));
        results.push({ item, rank, name });
      }
      continue;
    }
    section.append(items);
    container.append(section);
  }
  if (term && results.length) {
    results.sort((a,b) => a.rank - b.rank || a.name.localeCompare(b.name));
    const count = document.createElement("div");
    count.className = "search-count";
    count.setAttribute("role", "status");
    count.textContent = results.length + (results.length === 1 ? " result" : " results");
    const list = document.createElement("div");
    list.className = "node-search-results";
    list.append(...results.map(result => result.item));
    container.append(count, list);
  }
  if (!matches.length && !customMatches.length) {
    const empty = document.createElement("p");
    empty.className = "node-category-empty";
    empty.textContent = "No matching nodes.";
    container.append(empty);
  }
}
