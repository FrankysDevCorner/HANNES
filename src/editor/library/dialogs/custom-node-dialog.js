import { $, editorState, positions, groupLayouts } from "../../app/state.js";
import { nodeAt, setMessage } from "../../graph/model.js";
import { render } from "../../graph/node-view.js";
import { groupById, visibleGraph } from "../../groups/group-navigation.js";
import { definitionSignature } from "../definition-signature.js";
import { makeGraphTemplate } from "../graph-template.js";
import { reviseLibraryEntry } from "../identity.js";
import { persistLibrary } from "../library-store.js";
import { customNodeCategory, customNodeVisible, makeLibraryEntry, validateLibraryEntry } from "../library.js";

let pendingGroupId = null;

export function openTemplateDialog(index = null, groupId = null) {
  pendingGroupId = groupId;
  editorState.editingTemplateIndex = index;
  const entry = index === null ? null : editorState.libraryEntries[index];
  $("tf-template-title").textContent = entry ? "Edit Custom Node" : "Save Node Group as Custom Node";
  $("tf-template-name").value =
    entry?.name ??
    (groupId ? (groupById(groupId)?.name ?? "My Custom Node") : null) ??
    (editorState.activeGroupId
      ? `${groupById(editorState.activeGroupId).name ?? "Group"} Template`
      : "My Custom Node");
  $("tf-template-description").value = entry?.description ?? "";
  $("tf-template-mode").value = groupId ? "group" : (entry?.defaultInsertionMode ?? "nodes");
  $("tf-template-mode").closest("label").hidden = Boolean(groupId);
  $("tf-template-category").value = customNodeCategory(entry);
  $("tf-template-visible").checked = customNodeVisible(entry);
  $("tf-template-modal").hidden = false;
  $("tf-template-name").focus();
}

export function closeTemplateDialog() {
  $("tf-template-modal").hidden = true;
  editorState.editingTemplateIndex = null;
  pendingGroupId = null;
}

export function saveSelectedGroupToLibrary() {
  const node = nodeAt(editorState.selected);
  if (!node || node.type !== "group") return setMessage("Select a group node first.", true);
  openTemplateDialog(null, node.groupId);
}

export function bindCustomNodeDialog(openLibrary) {
  $("tf-template-close").onclick = closeTemplateDialog;
  $("tf-template-cancel").onclick = closeTemplateDialog;
  $("tf-template-modal").addEventListener("click", (event) => {
    if (event.target === $("tf-template-modal")) closeTemplateDialog();
  });
  $("tf-template-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = $("tf-template-name").value.trim();
    const description = $("tf-template-description").value.trim();
    const defaultInsertionMode = $("tf-template-mode").value;
    const category = $("tf-template-category").value;
    const visible = $("tf-template-visible").checked;
    try {
      const entry =
        editorState.editingTemplateIndex === null
          ? pendingGroupId
            ? makeLibraryEntry(pendingGroupId, editorState.groups, {
                name,
                description,
                instanceParameters: visibleGraph().nodes.find((n) => n.id === editorState.selected && n.type === "group" && n.groupId === pendingGroupId)?.parameters,
                appearance: visibleGraph().nodes.find((n) => n.id === editorState.selected && n.type === "group" && n.groupId === pendingGroupId)?.appearance,
                layout: Object.fromEntries(groupLayouts.get(pendingGroupId) ?? []),
              })
            : makeGraphTemplate(visibleGraph(), editorState.groups, {
                name,
                description,
                defaultInsertionMode,
                layout: Object.fromEntries(positions),
              })
          : {
              ...editorState.libraryEntries[editorState.editingTemplateIndex],
              name,
              description,
              defaultInsertionMode,
            };
      if (pendingGroupId) entry.defaultInsertionMode = "group";
      entry.category = category;
      entry.visible = visible;
      if (editorState.editingTemplateIndex !== null) Object.assign(entry, reviseLibraryEntry(editorState.libraryEntries[editorState.editingTemplateIndex], entry));
      validateLibraryEntry(entry);
      if (editorState.editingTemplateIndex === null) {
        editorState.libraryEntries.push(entry);
        if (!persistLibrary()) {
          editorState.libraryEntries.pop();
          return;
        }
      } else {
        const previous = editorState.libraryEntries[editorState.editingTemplateIndex];
        editorState.libraryEntries[editorState.editingTemplateIndex] = entry;
        if (!persistLibrary()) {
          editorState.libraryEntries[editorState.editingTemplateIndex] = previous;
          return;
        }
      }
      if (pendingGroupId && editorState.editingTemplateIndex === null) {
        const node = visibleGraph().nodes.find(n => n.id === editorState.selected && n.groupId === pendingGroupId);
        if (node) node.libraryOrigin = {libraryId:entry.libraryId,revision:entry.revision,definitionSignature:definitionSignature(node.groupId,editorState.groups)};
      }
      render();
      closeTemplateDialog();
      editorState.libraryTab = "custom";
      $("tf-library-search").value = "";
      openLibrary();
      setMessage(`Saved custom node ${name} to your local library.`);
    } catch (error) {
      setMessage(`Custom node save failed: ${error.message}`, true);
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("tf-template-modal").hidden) {
      closeTemplateDialog();
      event.stopPropagation();
    }
  });
}
