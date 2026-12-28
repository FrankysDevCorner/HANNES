// Project-local image assets. Runtime nodes continue to use data URLs;
// only the serialized project document contains asset references.
const IMAGE = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
import { biomeImageKeys, biomeBackgroundKey } from "../../engine/materials/biome-surface.js";
const KEYS = new Set([...biomeImageKeys, ...biomeImageKeys.map(biomeBackgroundKey)]);
const REF = "assetRef";
function visit(value, fn) {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const replacement = fn(value[i], String(i));
      if (replacement !== undefined) value[i] = replacement;
      else visit(value[i], fn);
    }
    return;
  }
  if (value && typeof value === "object")
    for (const [key, child] of Object.entries(value)) {
      const replacement = fn(child, key);
      if (replacement !== undefined) value[key] = replacement;
      else visit(child, fn);
    }
}
export function packProjectAssets(document) {
  const byData = new Map();
  const assets = {};
  let next = 1;
  for (const scope of [document.graph, ...(document.groups ?? [])]) {
    visit(scope, (value, key) => {
      if (
        (KEYS.has(key) || /^texture\d+$/.test(key)) &&
        typeof value === "string" &&
        IMAGE.test(value)
      ) {
        let id = byData.get(value);
        if (!id) {
          id = `image-${next++}`;
          byData.set(value, id);
          assets[id] = value;
        }
        return { [REF]: id };
      }
    });
  }
  document.assets = assets;
  return document;
}
export function validateProjectAssets(document) {
  const assets = document.assets;
  if (!assets || typeof assets !== "object" || Array.isArray(assets))
    throw new Error("Invalid project: missing assets");
  if (Object.keys(assets).some(id=>id.startsWith("model-")))
    throw Error("This R13–R15 project contains GLB models. Open it in R15 and retain your original file; R16 Studio does not manage game models.");
  for (const [id, data] of Object.entries(assets)) {
    if (!/^image-[1-9]\d*$/.test(id) || typeof data !== "string" || !IMAGE.test(data))
      throw new Error(`Invalid project: invalid image asset ${id}`);
  }
  for (const scope of [document.graph, ...(document.groups ?? [])])
    visit(scope, (value, key) => {
      if ((KEYS.has(key) || /^texture\d+$/.test(key)) && value !== null) {
        if (key !== "backgroundTexture" && typeof value === "string" && IMAGE.test(value))
          throw new Error("Invalid project: embedded image outside asset pool");
        if (
          value &&
          typeof value === "object" &&
          !Array.isArray(value) &&
          Object.keys(value).length === 1 &&
          typeof value[REF] === "string"
        ) {
          if (!Object.hasOwn(assets, value[REF]))
            throw new Error(`Invalid project: missing image asset ${value[REF]}`);
        } else if (typeof value === "object")
          throw new Error("Invalid project: malformed image reference");
      }
    });
}
export function unpackProjectAssets(document) {
  const assets = document.assets;
  for (const scope of [document.graph, ...(document.groups ?? [])])
    visit(scope, (value, key) => {
      if (
        (KEYS.has(key) || /^texture\d+$/.test(key)) &&
        value &&
        typeof value === "object" &&
        typeof value[REF] === "string"
      )
        return assets[value[REF]];
    });
  return document;
}
