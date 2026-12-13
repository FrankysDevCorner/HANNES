import { readSetting } from "../../shared/storage-migration.js";
import { newLibraryIdentity } from "./identity.js";
/** Library persistence (custom nodes, user templates) in localStorage. */
import { LIBRARY_STORAGE_KEY, TEMPLATE_STORAGE_KEY, editorState } from "../app/state.js";
import { setMessage } from "../graph/model.js";
import { LIBRARY_FORMAT, validateLibraryEntry } from "./library.js";
import { starterTemplates } from "./starter-templates.js";

export function loadTemplates() {
  try {
    const data = JSON.parse(readSetting(localStorage, TEMPLATE_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(data)) throw new Error("Invalid template storage.");
    editorState.userTemplates = data.filter((entry) => {
      try {
        validateLibraryEntry(entry);
        entry.format = LIBRARY_FORMAT;
        return true;
      } catch {
        return false;
      }
    });
  } catch (error) {
    editorState.userTemplates = [];
    setMessage(`Template storage unavailable: ${error.message}`, true);
  }
}

export function persistTemplates() {
  try {
    localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(editorState.userTemplates));
    return true;
  } catch (error) {
    setMessage(`Template storage failed: ${error.message}. Export templates as JSON.`, true);
    return false;
  }
}

export function loadLibrary() {
  try {
    const stored = JSON.parse(readSetting(localStorage, LIBRARY_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(stored)) throw new Error("Invalid saved library.");
    editorState.libraryEntries = stored.filter((entry) => {
      try {
        validateLibraryEntry(entry);
        entry.format = LIBRARY_FORMAT;
        return true;
      } catch {
        return false;
      }
    });
    const seen = new Set();
    let changed = false;
    for (const entry of editorState.libraryEntries) {
      if (!entry.libraryId || seen.has(entry.libraryId)) { Object.assign(entry, newLibraryIdentity()); changed = true; }
      seen.add(entry.libraryId);
    }
    if (changed) persistLibrary();
  } catch (error) {
    editorState.libraryEntries = [];
    setMessage(`Library storage unavailable: ${error.message}`, true);
  }
}

export function persistLibrary() {
  try {
    localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(editorState.libraryEntries));
    document.dispatchEvent(new CustomEvent("hannes:library-changed"));
    return true;
  } catch (error) {
    setMessage(
      `Library storage failed: ${error.message}. Export your library entries as JSON.`,
      true,
    );
    return false;
  }
}

// Move entries created by the old "Save as Template" action into Custom Nodes.
// Persist first; never delete the old copy if browser storage rejects the write.
export function migrateSavedTemplatesToCustomNodes() {
  if (!editorState.userTemplates.length) return;
  const previous = editorState.libraryEntries;
  const fingerprints = new Set(editorState.libraryEntries.map((entry) => JSON.stringify(entry)));
  const additions = editorState.userTemplates.filter(
    (entry) => !fingerprints.has(JSON.stringify(entry)),
  );
  if (additions.length) {
    editorState.libraryEntries = [...editorState.libraryEntries, ...additions.map(entry => ({ ...entry, ...newLibraryIdentity() }))];
    if (!persistLibrary()) {
      editorState.libraryEntries = previous;
      return;
    }
  }
  const old = editorState.userTemplates;
  editorState.userTemplates = [];
  if (!persistTemplates()) editorState.userTemplates = old;
}

export const allTemplates = () => starterTemplates;
