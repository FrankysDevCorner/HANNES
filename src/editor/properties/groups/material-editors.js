import { select } from "../../graph/selection.js";
import { groupMaterialEditors } from "../../groups/group-material-navigation.js";
import { enterGroup, groupById, visibleGraph } from "../../groups/group-navigation.js";
import { openMaterialStudio } from "../materials/material-studio.js";

/** Material editors exposed by a Nodegroup. */
export function renderGroupMaterialEditors(pane, node) {
  const group = groupById(node.groupId);
  const editors = groupMaterialEditors(group);
  if (editors.length) {
    const section = document.createElement("section");
    section.className = "group-material-shortcuts";
    const heading = document.createElement("h4");
    heading.textContent = "Group materials";
    section.append(heading);
    for (const entry of editors) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "material-studio-launch";
      button.textContent = `Edit ${entry.label}`;
      button.title = entry.label === "PBR Material Layers"
        ? `Edit ${entry.label} inside this group`
        : `Open Material Studio for ${entry.label} inside this group`;
      button.addEventListener("click", () => {
        enterGroup(node.groupId, node.id);
        const material = visibleGraph().nodes.find((candidate) => candidate.id === entry.id);
        if (!material) return;
        select(material.id);
        if(material.type!=="pbr-material-layers")openMaterialStudio(material);
      });
      section.append(button);
    }
    const note = document.createElement("p");
    note.className = "hint";
    note.textContent = "Edits update the shared group definition and all its instances.";
    section.append(note);
    pane.append(section);
  }
}
