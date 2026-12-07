import { PREVIEW_MODES } from "../../shared/preview-modes.js";

/** Project-scoped settings. Device preferences are stored by their owning feature. */
export const DEFAULT_SETTINGS = Object.freeze({
  preview: "layers",
});
export function normalizeSettings(value = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid project settings");
  const preview = value.preview === undefined ? DEFAULT_SETTINGS.preview : value.preview;
  if (!PREVIEW_MODES.includes(preview)) throw new Error("Invalid project setting: preview");
  // Unknown legacy keys are ignored so old v2 projects remain loadable.
  // Only active settings are written back on the next save.
  return {
    preview,
  };
}
