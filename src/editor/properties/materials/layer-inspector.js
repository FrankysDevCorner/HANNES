import { renderVisualHelp } from '../parameters/visual-help.js';
import { materialLayers } from "./layer-values.js";
import { evaluate } from "../../evaluation/evaluate.js";
import { captureHistory, commitHistory } from "../../project/history-controller.js";
import { editMaterialLayerList } from "./material-layer-edit.js";
import { refreshInspector } from "../inspector-refresh.js";
import { appendMaterialNumericControls } from "./field-controls.js";
import { openMaterialStudio } from "./dialogs/studio-dialog.js";

export function renderMaterialLayerControls(node, pane) {
  const hasSetup = Array.isArray(node.parameters?.layers) && node.parameters.layers.length > 0;
  const update = (action) => {
    const before = captureHistory();
    const next = structuredClone(materialLayers(node));
    action(next);
    node.parameters.layers = next;
    commitHistory(before);
    evaluate();
    refreshInspector(node.id, pane);
  };

  const intro = document.createElement("p");
  intro.textContent = hasSetup
    ? "Review layer names and elevation here. Add and configure materials in Material Studio."
    : "Create and configure material layers in Material Studio.";
  const studioButton = document.createElement("button");
  studioButton.type = "button";
  studioButton.className = "material-studio-launch";
  studioButton.textContent = "Open Material Studio";
  studioButton.addEventListener("click", () => openMaterialStudio(node));
  pane.append(intro, studioButton);

  // Do not expose the legacy default layers before the user creates a setup.
  if (!hasSetup) return;

  const layers = materialLayers(node);
  layers.forEach((layer, i) => {
    const card = document.createElement("div");
    card.className = "property material-layer-property";
    const header = document.createElement("div");
    header.className = "material-layer-header";
    const heading = document.createElement("strong");
    heading.textContent = `Layer ${String(i + 1).padStart(2, "0")}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "material-layer-remove";
    remove.textContent = "×";
    remove.title = "Remove layer";
    remove.setAttribute("aria-label", `Remove layer ${i + 1}`);
    remove.disabled = layers.length <= 1;
    remove.addEventListener("click", () => update((items) => {
      items.splice(0, items.length, ...editMaterialLayerList(items, i, "remove").layers);
    }));
    header.append(heading, remove);
    card.append(header);

    const name = document.createElement("input");
    name.type = "text";
    name.value = layer.name ?? `Layer ${i + 1}`;
    name.maxLength = 64;
    name.addEventListener("change", () => update((items) => {
      items[i].name = name.value.slice(0, 64);
    }));
    const nameLabel = document.createElement("label");
    nameLabel.className = "material-layer-field";
    const nameCaption = document.createElement("span");
    nameCaption.textContent = "Material name";
    nameLabel.append(nameCaption, name);
    card.append(nameLabel);

    const height = document.createElement("input");
    height.type = "number";
    height.min = "0";
    height.max = "1";
    height.step = "any";
    height.value = String(layer.height ?? 0.5);
    height.addEventListener("change", () => {
      const value = Number(height.value);
      if (!Number.isFinite(value)) {
        height.value = String(layer.height ?? 0.5);
        return;
      }
      update((items) => { items[i].height = Math.max(0, Math.min(1, value)); });
    });
    const heightLabel = document.createElement("label");
    heightLabel.className = "material-layer-field";
    const heightCaption = document.createElement("span");
    heightCaption.textContent = "Elevation";
    heightLabel.append(heightCaption, height);
    card.append(heightLabel);
    appendMaterialNumericControls(heightLabel, height, {
      min: 0,
      max: 1,
      step: 0.01,
      defaultValue: layer.height ?? 0.5,
      label: "Elevation",
    });
    renderVisualHelp(node,{id:"elevation",label:"Elevation"},heightLabel);

    if (node.type === "procedural-material-distribution") {
      const distribution = document.createElement("section");
      distribution.className = "material-layer-section";
      const sectionTitle = document.createElement("strong");
      sectionTitle.className = "material-layer-section-title";
      sectionTitle.textContent = "Distribution";
      distribution.append(sectionTitle);
      for (const [field, caption] of [
        ["slopeBias", "Slope influence"],
        ["riverBias", "River influence"],
        ["noiseBias", "Noise influence"],
      ]) {
        const input = document.createElement("input");
        input.type = "number";
        input.min = "-4";
        input.max = "4";
        input.step = "any";
        input.value = String(layer[field] ?? 0);
        input.addEventListener("change", () => {
          const value = Number(input.value);
          if (!Number.isFinite(value)) {
            input.value = String(layer[field] ?? 0);
            return;
          }
          update((items) => { items[i][field] = Math.max(-4, Math.min(4, value)); });
        });
        const row = document.createElement("label");
        row.className = "material-layer-field";
        const captionNode = document.createElement("span");
        captionNode.textContent = caption;
        row.append(captionNode, input);
        distribution.append(row);
        appendMaterialNumericControls(row, input, {
          min: -4,
          max: 4,
          step: 0.25,
          defaultValue: 0,
          label: caption,
        });
      }
      card.append(distribution);
    }
    pane.append(card);
  });
}
