const FORMAT = "hannes-export-manifest";

/** Metadata shared by downloadable HANNES exports and Library JSON imports. */
export function createExportManifest({ category, assetType, name, source, files = [], details = {} }) {
  if (!category || !assetType || !name) throw new TypeError("Export manifest needs category, asset type and name.");
  return {
    format: FORMAT,
    version: 1,
    category,
    assetType,
    name,
    source: structuredClone(source ?? {}),
    files: structuredClone(files),
    ...structuredClone(details),
  };
}

export function exportManifestFile(manifest) {
  return {
    name: "manifest.json",
    data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
  };
}

export function isHannesExportManifest(manifest) {
  return [FORMAT, "terraforge-export-manifest"].includes(manifest?.format) && manifest.version === 1 &&
    typeof manifest.category === "string" && typeof manifest.assetType === "string" &&
    typeof manifest.name === "string";
}
