import { loadHtmlFragment } from "../../shared/dom.js";

const fragments = [
  ["project-actions-menu", "../project/menu/project-menu.html", "Project menu"],
  ["workspace-actions-menu", "./workspace/menu/workspace-menu.html", "Workspace menu"],
  ["project-settings-modal", "../project/dialogs/settings/settings.html", "HANNES Settings"],
  ["snapshot-modal", "../project/dialogs/snapshots/snapshots.html", "Project Snapshots"],
  ["hannes-library-modal", "../library/dialogs/library-dialog.html", "Node Library"],
  ["hannes-template-modal", "../library/dialogs/custom-node-dialog.html", "Custom Node dialog"],
  ["node-context-menu", "../graph/context-menu/context-menu.html", "Graph context menu"],
];

export async function mountEditorFragments(workspaceReady) {
  const elements = await Promise.all(fragments.map(async ([id, path, label]) => {
    const element = await loadHtmlFragment(new URL(path, import.meta.url), label);
    if (element.id !== id) throw new Error(`Invalid markup for ${label}.`);
    return element;
  }));

  // The menu slots are inside the Graph panel fragment.
  await workspaceReady;
  const slots = elements.map(({ id }) => {
    const slot = document.querySelector(`template[data-fragment-slot="${id}"]`);
    if (!slot) throw new Error(`Missing editor slot for ${id}.`);
    return slot;
  });
  slots.forEach((slot, index) => slot.replaceWith(elements[index]));
}
