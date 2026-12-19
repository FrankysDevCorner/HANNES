import { bindBackdrop } from '../../shared/dialogs/window-stack.js';
import { TEMPLATE_CATEGORIES } from "../starter-templates.js";
import { bindCustomNodeDialog } from "./custom-node-dialog.js";
import { newLibraryIdentity } from "../identity.js";
/** Library modal, template dialog and library import. */
import { setMessage } from "../../graph/model.js";
import {
  loadLibrary,
  loadTemplates,
  migrateSavedTemplatesToCustomNodes,
  persistLibrary,
} from "../library-store.js";
import {
  closeLibrary,
  openLibrary,
  renderLibrary,
  renderPresets,
} from "./library-dialog.js";
import { CUSTOM_NODE_CATEGORIES, parseLibraryEntry } from "../library.js";
import { $, editorState } from "../../app/state.js";

export function bindLibrary() {
  loadLibrary();
  loadTemplates();
  migrateSavedTemplatesToCustomNodes();
  for (const category of CUSTOM_NODE_CATEGORIES) {
    for (const id of ["hannes-template-category", "hannes-library-custom-category"]) {
      const option = document.createElement("option");
      option.value = option.textContent = category;
      $(id).append(option);
    }
  }
  for (const category of new Set([...TEMPLATE_CATEGORIES, ...editorState.userTemplates.map(e => e.category).filter(Boolean)])) {
    const option = document.createElement("option");
    option.value = option.textContent = category;
    $("hannes-library-category").append(option);
  }
  $("hannes-library-category").value = "Game Worlds";
  document.addEventListener("hannes:browse-node-templates", event => {
    if (typeof event.detail?.type !== "string") return;
    editorState.libraryTab = "templates";
    $("hannes-library-level").value = "";
    $("hannes-library-category").value = "";
    $("hannes-library-search").value = `node:${event.detail.type}`;
    openLibrary();
  });
  document.addEventListener("hannes:browse-academy-template", event => {
    const id = event.detail?.id;
    if (typeof id !== "string" || !id.startsWith("hannes-starter-")) return;
    closeLibrary();
    editorState.libraryTab = "templates";
    $("hannes-library-level").value = "";
    $("hannes-library-category").value = "";
    $("hannes-library-search").value = `template:${id}`;
    openLibrary();
    $("toggle-node-palette").setAttribute("aria-expanded", "true");
  });
  renderPresets();
  $("hannes-library-close").onclick = closeLibrary;
  bindBackdrop($("hannes-library-modal"), closeLibrary);
  $("hannes-library-templates").onclick = () => {
    editorState.libraryTab = "templates";
    renderLibrary();
  };
  $("hannes-library-custom").onclick = () => {
    editorState.libraryTab = "custom";
    renderLibrary();
  };
  $("hannes-library-scripts").onclick = () => { editorState.libraryTab = "scripts"; renderLibrary(); };
  if ($("hannes-library-assets")) $("hannes-library-assets").onclick = () => { editorState.libraryTab = "assets"; renderLibrary(); };
  $("hannes-library-script-category").onchange = renderLibrary;
  const search = $("hannes-library-search");
  search.oninput = () => {
    // Start broad once. A filter chosen during a search belongs to the user.
    if (search.value.trim() && search.dataset.searchActive !== "true") {
      const current = editorState.libraryTab;
      const categoryId = current === "templates" ? "hannes-library-category" :
        current === "custom" ? "hannes-library-custom-category" :
        current === "scripts" ? "hannes-library-script-category" : null;
      if (categoryId) $(categoryId).value = "";
      if (current === "templates") $("hannes-library-level").value = "";
    }
    renderLibrary();
  };
  $("hannes-library-level").onchange = renderLibrary;
  $("hannes-library-category").onchange = renderLibrary;
  $("hannes-library-custom-category").onchange = renderLibrary;
  $("hannes-library-show-hidden").onchange = renderLibrary;

  bindCustomNodeDialog(openLibrary);
  $("library-import").onclick = () => $("library-file").click();
  $("library-file").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error("Library entry exceeds 1 MB.");
      const entry = parseLibraryEntry(await file.text());
      if (!entry.libraryId || editorState.libraryEntries.some(e => e.libraryId === entry.libraryId)) Object.assign(entry, newLibraryIdentity());
      editorState.libraryEntries.push(entry);
      if (!persistLibrary()) {
        editorState.libraryEntries.pop();
        return;
      }
      renderLibrary();
      setMessage(`Imported ${entry.name} into the node library.`);
    } catch (error) {
      setMessage(`Library import failed: ${error.message}`, true);
    }
  });
}
