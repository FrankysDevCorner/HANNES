import { $, editorState } from "../app/state.js";
import { starterTemplates } from "../library/starter-templates.js";
import { insertLibraryEntry } from "../library/dialogs/library-dialog.js";
import { fitGraph } from "./view-transform.js";

const key = "hannes-hide-quick-start";
let dismissed = false;
function emptyRoot() {
  const { graph, activeGroupId } = editorState;
  return !activeGroupId && !graph.nodes.length && !graph.frames?.length;
}

export function updateQuickStart() {
  $("quick-start").hidden = dismissed || !emptyRoot();
}

export function bindQuickStart() {
  const box = $("quick-start");
  try { dismissed = localStorage.getItem(key) === "true"; } catch {}
  box.onpointerdown = box.onwheel = e => e.stopPropagation();
  for (const slug of ["quiet-ridges", "emerald-valley", "clay-island"]) {
    const entry = starterTemplates.find(t => t.rootGroupId === "terraforge-starter-" + slug);
    if (!entry) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.title = entry.description;
    const image = new Image();
    image.alt = "";
    image.src = "assets/quick-start/" + slug + ".png";
    button.append(image, entry.name);
    button.onclick = () => {
      if (!emptyRoot()) return;
      insertLibraryEntry(entry, "nodes", { singleRow: true });
      fitGraph();
    };
    $("quick-examples").append(button);
  }
  $("quick-lesson").onclick = () => document.dispatchEvent(
    new CustomEvent("terraforge:open-academy", { detail: { lesson: "first-terrain" } })
  );
  const toggle = $("quick-toggle");
  function setVisible(visible) {
    dismissed = !visible;
    toggle.checked = visible;
    try { localStorage.setItem(key, String(dismissed)); } catch {}
    updateQuickStart();
  }
  toggle.checked = !dismissed;
  toggle.onchange = () => setVisible(toggle.checked);
  $("quick-blank").onclick = () => setVisible(false);
  updateQuickStart();
}
