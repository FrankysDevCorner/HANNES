import { createExportManifest, isHannesExportManifest, exportManifestFile } from "../export/shared/export-manifest.js";
import { readZipFiles, zipFiles } from "../export/shared/zip-export.js";
import { prepareTexture } from "./asset-store.js";
import { makeThumbnail } from "./asset-visual.js";
import { resolveAsset } from "./asset-resolver.js";
const encoder = new TextEncoder(), decoder = new TextDecoder("utf-8", { fatal: true });
const mimeExtensions = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const extensionMimes = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
const imageData = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
function bytesFromDataUrl(value) {
    if (typeof value !== "string" || !imageData.test(value))
        throw new Error("A material image must be a PNG, JPEG or WebP data URL.");
    const comma = value.indexOf(","), binary = atob(value.slice(comma + 1)), bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++)
        bytes[i] = binary.charCodeAt(i);
    return { mime: value.slice(5, value.indexOf(";")), bytes };
}
async function prepareImage(bytes, mime, name) {
    const asset = await prepareTexture(new File([bytes], name, { type: mime }));
    try {
        asset.thumbnail = await makeThumbnail(asset.blob);
    }
    catch { }
    return asset;
}
/** Export a portable preset package: JSON references ordinary image files, never Base64 image payloads. */
export async function exportMaterialPresetPackage({ name, layers, source }) {
    const exportedLayers = structuredClone(layers), imageFiles = [];
    for (let i = 0; i < exportedLayers.length; i++) {
        const layer = exportedLayers[i];
        for (const [key, reference, kind] of [["texture", "textureFile", "albedo"], ["normalMap", "normalMapFile", "normal"], ["roughnessMap", "roughnessFile", "roughness"], ["metallicMap", "metallicFile", "metallic"], ["bumpMap", "bumpFile", "height"], ["aoMap", "aoFile", "ao"]]) {
            const value = layer[key];
            delete layer[`${key}AssetId`];
            delete layer[`${key}PbrAssetId`];
            if (!value) {
                delete layer[reference];
                continue;
            }
            const { mime, bytes } = bytesFromDataUrl(value), extension = mimeExtensions[mime];
            const path = `textures/layer-${String(i + 1).padStart(2, "0")}-${kind}.${extension}`;
            layer[reference] = path;
            delete layer[key];
            imageFiles.push({ name: path, data: bytes, mime });
        }
        delete layer.pbrSetId;
        delete layer.pbrSetName;
    }
    const material = { format: "hannes-material-preset", version: 1, name, layers: exportedLayers };
    const files = [{ name: "material.json", data: encoder.encode(JSON.stringify(material, null, 2)) }, ...imageFiles];
    const manifest = createExportManifest({
        category: "material-presets", assetType: "material-preset", name,
        source: source ?? {},
        files: files.map(file => ({ path: file.name, encoding: file.name === "material.json" ? "JSON" : "Original image file", ...(file.mime ? { mime: file.mime } : {}) })),
    });
    return zipFiles([exportManifestFile(manifest), ...files]);
}
/** Parse a material preset ZIP, or a legacy standalone JSON preset, for Library import. */
export async function importMaterialPresetPackage(file, expectedCategory = "") {
    const isZip = /\.zip$/i.test(file.name) || file.type === "application/zip";
    let manifest, material, layers, entries = null;
    if (isZip) {
        entries = await readZipFiles(await file.arrayBuffer());
        if (!entries.has("manifest.json") || !entries.has("material.json"))
            throw new Error("Material ZIP needs manifest.json and material.json.");
        try {
            manifest = JSON.parse(decoder.decode(entries.get("manifest.json")));
            material = JSON.parse(decoder.decode(entries.get("material.json")));
        }
        catch {
            throw new Error("Invalid JSON inside the material ZIP.");
        }
        if (!isHannesExportManifest(manifest))
            throw new Error("Material ZIP has no supported HANNES export manifest.");
        const declared = manifest.files;
        if (!Array.isArray(declared) || new Set(declared.map(item => item?.path)).size !== declared.length || declared.some(item => typeof item?.path !== "string" || !entries.has(item.path)))
            throw new Error("Material manifest lists missing or duplicate files.");
        if (entries.size !== declared.length + 1 || !declared.some(item => item.path === "material.json"))
            throw new Error("Material ZIP contains files not listed in its manifest.");
        if (!["hannes-material-preset", "terraforge-material-preset"].includes(material?.format) || material.version !== 1)
            throw new Error("Unsupported material.json format.");
        layers = material.layers;
    }
    else {
        let document;
        try {
            document = JSON.parse(await file.text());
        }
        catch {
            throw new Error("Invalid JSON file.");
        }
        if (document?.manifest) {
            manifest = document.manifest;
            if (!isHannesExportManifest(manifest))
                throw new Error("This JSON has no supported HANNES export manifest.");
            layers = document?.payload?.layers;
            material = document?.payload;
        }
        else if (["hannes-material-preset", "terraforge-material-preset"].includes(document?.format) && document.version === 1) {
            manifest = { category: "material-presets", assetType: "material-preset", name: document.name };
            layers = document.layers;
            material = document;
        }
        else
            throw new Error("This JSON is not a supported HANNES Material Preset.");
    }
    const selectedCategory = expectedCategory || "";
    if (selectedCategory && selectedCategory !== manifest.category)
        throw new Error(`This file belongs to “${manifest.category}”, but the Library is filtered to “${selectedCategory}”. Change the asset filter and import again.`);
    if (manifest.category !== "material-presets" || manifest.assetType !== "material-preset")
        throw new Error(`The Library cannot import “${manifest.category}” as a Material Preset.`);
    const name = String(manifest.name || material?.name || "").trim();
    if (!name || name.length > 64)
        throw new Error("Material JSON needs a name of 1–64 characters.");
    if (!Array.isArray(layers) || layers.length < 1 || layers.length > 64)
        throw new Error("Material JSON must contain 1–64 layers.");
    const assets = new Map(), normalizedLayers = [];
    const imageFor = async (path) => {
        if (!entries || !entries.has(path))
            throw new Error(`Material image is missing from ZIP: ${path}`);
        const extension = path.split(".").pop().toLowerCase(), mime = extensionMimes[extension];
        if (!mime)
            throw new Error(`Unsupported material image format: ${path}`);
        if (!assets.has(path))
            assets.set(path, await prepareImage(entries.get(path), mime, path.split("/").pop()));
        const asset = assets.get(path), data = await resolveAsset(asset, "data-url");
        return { asset, data };
    };
    for (let index = 0; index < layers.length; index++) {
        const source = layers[index];
        if (!source || typeof source !== "object" || Array.isArray(source))
            throw new Error(`Invalid material layer ${index + 1}.`);
        if (typeof source.height !== "number" || !Number.isFinite(source.height) || source.height < 0 || source.height > 1)
            throw new Error(`Layer ${index + 1} has an invalid elevation.`);
        if (typeof source.color !== "string" || !/^#[0-9a-f]{6}$/i.test(source.color))
            throw new Error(`Layer ${index + 1} has an invalid color.`);
        const layer = structuredClone(source);
        for (const id of Object.keys(layer))
            if (/AssetId$/.test(id))
                delete layer[id];
        if (typeof layer.name === "string")
            layer.name = layer.name.slice(0, 64);
        for (const [key, pathKey] of [["texture", "textureFile"], ["normalMap", "normalMapFile"], ["roughnessMap", "roughnessFile"], ["metallicMap", "metallicFile"], ["bumpMap", "bumpFile"], ["aoMap", "aoFile"]]) {
            const reference = layer[pathKey];
            delete layer[pathKey];
            if (entries && reference) {
                if (typeof reference !== "string" || reference.startsWith("/") || reference.split("/").some(part => !part || part === "." || part === ".."))
                    throw new Error(`Layer ${index + 1} has an unsafe ${pathKey} path.`);
                if (layer[key] != null)
                    throw new Error(`Layer ${index + 1} embeds ${key} data in JSON; use a separate image file.`);
                const { asset, data } = await imageFor(reference);
                layer[key] = data;
                layer[`${key}AssetId`] = asset.id;
                layer[`${key}Name`] = asset.name;
            }
            else if (layer[key] != null) {
                if (entries)
                    throw new Error(`Layer ${index + 1} embeds ${key} data in JSON; use a separate image file.`);
                const { mime, bytes } = bytesFromDataUrl(layer[key]), asset = await prepareImage(bytes, mime, `${name}-layer-${index + 1}-${key}`);
                assets.set(asset.id, asset);
                layer[key] = await resolveAsset(asset, "data-url");
                layer[`${key}AssetId`] = asset.id;
                layer[`${key}Name`] = asset.name;
            }
        }
        normalizedLayers.push(layer);
    }
    const uniqueAssets = [...new Map([...assets.values()].map(asset => [asset.id, asset])).values()];
    return { name, layers: normalizedLayers, assets: uniqueAssets };
}
/** Export a Library preset without modifying its stored layers. */
export async function exportLibraryMaterialPreset(record, db) {
    if (record?.kind !== "preset")
        throw Error("Material preset no longer exists.");
    const layers = structuredClone(record.layers ?? (record.layer ? [record.layer] : []));
    if (!layers.length || layers.length > 64)
        throw Error("Material preset must contain 1–64 layers.");
    for (const layer of layers) {
        for (const key of ["texture", "normalMap", "roughnessMap", "metallicMap", "bumpMap", "aoMap"]) {
            if (layer[key] || !layer[`${key}AssetId`])
                continue;
            const image = await db.get(layer[`${key}AssetId`]);
            if (!image?.blob)
                throw Error(`Missing material image: ${layer[`${key}Name`] || key}.`);
            if (key === "normalMap" && layer.normalMapPbrAssetId) {
                const set = await db.get(layer.normalMapPbrAssetId);
                if (!set || set.normalConvention === "directx")
                    throw Error("The converted normal map is missing. Reassign the PBR set before exporting.");
            }
            layer[key] = await resolveAsset(image, "data-url");
        }
    }
    const bytes = await exportMaterialPresetPackage({ name: record.name, layers, source: { library: "assets" } });
    if (bytes.size > 130 * 1024 * 1024)
        throw Error("Material package exceeds the 130 MiB Library import limit.");
    return bytes;
}
