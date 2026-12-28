import { legacyResolution, TERRAIN_RESOLUTIONS } from "./terrain-resolution.js";
import { normalizeWorldOptions } from "../export/world/world-options.js";
import { PREVIEW_MODES } from "../../shared/preview-modes.js";

/** Project-scoped settings. Device preferences are stored by their owning feature. */
export const MAX_SNAPSHOTS = 20;
export const DEFAULT_SETTINGS = Object.freeze({
  preview: "layers",
  terrainHeightPercent: 100,
});
export function normalizeSettings(value = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid project settings");
  const preview = value.preview === undefined ? DEFAULT_SETTINGS.preview : value.preview;
  if (!PREVIEW_MODES.includes(preview)) throw new Error("Invalid project setting: preview");
  // Only active settings are written back on the next save.
  const terrainHeightPercent = value.terrainHeightPercent === undefined
    ? DEFAULT_SETTINGS.terrainHeightPercent : value.terrainHeightPercent;
  if (!Number.isInteger(terrainHeightPercent) || terrainHeightPercent < 20 ||
      terrainHeightPercent > 200 || terrainHeightPercent % 10 !== 0)
    throw Error("Invalid terrain height. Choose 20–200% in steps of 10%.");
  const terrainResolution = value.terrainResolution ?? legacyResolution();
  const snapshotLimit = value.snapshotLimit ?? MAX_SNAPSHOTS;
  const snapshotPolicy = value.snapshotPolicy ?? "ask";
  const snapshotWarning = value.snapshotWarning ?? 80;
  const snapshotImages = value.snapshotImages ?? true;
  const gameEnabled = value.gameEnabled ?? true;
  const gameWorld = normalizeWorldOptions(value.gameWorld);
  if (!TERRAIN_RESOLUTIONS.includes(terrainResolution) ||
      !Number.isInteger(snapshotLimit) || snapshotLimit < 1 || snapshotLimit > MAX_SNAPSHOTS ||
      !["ask","replace","stop"].includes(snapshotPolicy) ||
      ![0,50,75,80,90].includes(snapshotWarning) || typeof snapshotImages !== "boolean" || typeof gameEnabled !== "boolean")
    throw Error("Invalid terrain or snapshot settings");
  return {
    preview, terrainResolution, terrainHeightPercent, snapshotLimit, snapshotPolicy, snapshotWarning, snapshotImages, gameEnabled, gameWorld,
  };
}
