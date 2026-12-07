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
    for (const id of ["tf-template-category", "tf-library-custom-category"]) {
      const option = document.createElement("option");
      option.value = option.textContent = category;
      $(id).append(option);
    }
  }
  for (const category of new Set([...TEMPLATE_CATEGORIES, ...editorState.userTemplates.map(e => e.category).filter(Boolean)])) {
    const option = document.createElement("option");
    option.value = option.textContent = category;
    $("tf-library-category").append(option);
  }
  document.addEventListener("terraforge:browse-node-templates", event => {
    if (typeof event.detail?.type !== "string") return;
    editorState.libraryTab = "templates";
    $("tf-library-level").value = "";
    $("tf-library-category").value = "";
    $("tf-library-search").value = `node:${event.detail.type}`;
    openLibrary();
  });
  document.addEventListener("terraforge:browse-academy-template", event => {
    const id = event.detail?.id;
    if (typeof id !== "string" || !id.startsWith("terraforge-starter-")) return;
    closeLibrary();
    editorState.libraryTab = "templates";
    $("tf-library-level").value = "";
    $("tf-library-category").value = "";
    $("tf-library-search").value = `template:${id}`;
    openLibrary();
    $("toggle-node-palette").setAttribute("aria-expanded", "true");
  });
  renderPresets();
  $("tf-library-close").onclick = closeLibrary;
  $("tf-library-modal").addEventListener("click", (event) => {
    if (event.target === $("tf-library-modal")) closeLibrary();
  });
  $("tf-library-templates").onclick = () => {
    editorState.libraryTab = "templates";
    renderLibrary();
  };
  $("tf-library-custom").onclick = () => {
    editorState.libraryTab = "custom";
    renderLibrary();
  };
  $("tf-library-scripts").onclick = () => { editorState.libraryTab = "scripts"; renderLibrary(); };
  if ($("tf-library-assets")) $("tf-library-assets").onclick = () => { editorState.libraryTab = "assets"; renderLibrary(); };
  $("tf-library-script-category").onchange = renderLibrary;
  $("tf-library-search").oninput = renderLibrary;
  $("tf-library-level").onchange = renderLibrary;
  $("tf-library-category").onchange = renderLibrary;
  $("tf-library-custom-category").onchange = renderLibrary;
  $("tf-library-show-hidden").onchange = renderLibrary;
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("tf-library-modal").hidden) {
      closeLibrary();
      event.stopPropagation();
    }
  });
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
