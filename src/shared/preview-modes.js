/** One canonical list for the viewer and the project preview preference. */
export const PREVIEW_MODE_OPTIONS = Object.freeze([
  { value: "terrain", label: "Terrain" },
  { value: "pbr", label: "PBR (Normal)" },
  { value: "pbr-bump", label: "PBR (Bump)" },
  { value: "layers", label: "Material Layers" },
  { value: "splat-planar", label: "Texture Splatting" },
  { value: "splat", label: "Texture Splatting + Triplanar" },
  { value: "channel-albedo", label: "Channel: Albedo" },
  { value: "channel-roughness", label: "Channel: Roughness" },
  { value: "channel-metallic", label: "Channel: Metallic" },
  { value: "channel-normal", label: "Channel: Normal" },
  { value: "channel-bump", label: "Channel: Bump" },
  { value: "channel-splat", label: "Channel: Splat (first 4)" },
  { value: "grayscale", label: "Grayscale" },
  { value: "elevation", label: "Elevation" },
]);

export const PREVIEW_MODES = Object.freeze(PREVIEW_MODE_OPTIONS.map(({ value }) => value));

export function populatePreviewModeSelect(select) {
  const document = select?.ownerDocument;
  if (!select || !document) return;
  select.replaceChildren(...PREVIEW_MODE_OPTIONS.map(({ value, label }) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    return option;
  }));
}
