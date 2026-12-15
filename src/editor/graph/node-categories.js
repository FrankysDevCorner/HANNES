/** Palette-only classification. Operation types, ports and serialization stay stable. */
export const preferredCategoryOrder = [
  "Generators",
  "Modifiers",
  "Game Design",
  "Scripting",
  "Math & Values",
  "Filters",
  "Masks",
  "Materials",
  "Advanced Materials",
  "Compositing",
  "Output",
  "Other",
];
export function categoryForOperation(def) {
  return def.category ?? "Other";
}

/** Shared visual accents for graph node headers and palette categories. */
export const categoryAccents = Object.freeze({
  Generators: "#4e9fb3",
  Modifiers: "#c18b57",
  "Game Design": "#58b3a5",
  Scripting: "#58a6d5",
  "Math & Values": "#8f8bd1",
  Filters: "#659bb7",
  Masks: "#70ad85",
  Materials: "#b58bd2",
  "Advanced Materials": "#9b82ad",
  Compositing: "#c18c9b",
  Output: "#d1b16d",
  Other: "#8fa0ad",
});
export function accentForCategory(category) {
  return categoryAccents[category] ?? categoryAccents.Other;
}
