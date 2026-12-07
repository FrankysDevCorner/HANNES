import { materialAssetLabel } from "./material-asset-name.js";

export function appendAssetName(input, layer, key) {
  const label = document.createElement("span");
  label.className = "material-asset-name";
  label.textContent = materialAssetLabel(layer, key);
  label.title = label.textContent;
  input.after(label);
}

export function appendMaterialNumericControls(container, input, { min, max, step, defaultValue, label }) {
  const slider = document.createElement("input");
  slider.type = "range";
  slider.min = min;
  slider.max = max;
  slider.step = step;
  slider.value = input.value;
  slider.title = `${label}: ${min} – ${max}, step ${step}`;
  slider.addEventListener("input", () => {
    input.value = slider.value;
  });
  slider.addEventListener("change", () => input.dispatchEvent(new Event("change")));
  input.addEventListener("input", () => {
    const n = Number(input.value);
    if (input.value.trim() !== "" && Number.isFinite(n))
      slider.value = Math.max(min, Math.min(max, n));
  });
  const reset = document.createElement("button");
  reset.type = "button";
  reset.textContent = "↺";
  reset.title = `Reset ${label} to default (${defaultValue})`;
  reset.addEventListener("click", () => {
    input.value = defaultValue;
    input.dispatchEvent(new Event("change"));
  });
  const fieldRow = document.createElement("div");
  fieldRow.className = "property-field-row property-field-row--slider";
  input.before(fieldRow);
  fieldRow.append(input, slider, reset);
}
