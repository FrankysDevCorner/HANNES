import { readSetting } from "../../shared/storage-migration.js";
import { readTerrainResolution } from "../project/terrain-resolution.js";
import { normalizeScriptInputs } from "../../engine/script/script-inputs.js";
import { normalizeScriptOutputs } from "../../engine/script/script-outputs.js";
import { normalizeScriptControls } from "../../engine/script/script-controls.js";
import { createExportManifest, isHannesExportManifest } from "../export/shared/export-manifest.js";
const key = 'hannes.script-library.v1';
export function scriptPresetParameters(entry, defaults) {
    const processing = entry.category === 'Input Processing' && !entry.parameters;
    const config = processing ? { scriptInputs: [{ id: "script-in-primary", name: "terrain", optional: true }], ...(entry.title === "Two Terrain Blend" ? { scriptInputMode: "legacy", scriptInputs: [] } : {}), ...(entry.title === "Adjustable Gain" ? { scriptControls: [{ id: "gain", type: "number", value: .5 }] } : {}) } : {};
    return { ...defaults, scriptInputMode: entry.parameters && entry.category === 'My Scripts' ? 'legacy' : 'custom', scriptResolution: readTerrainResolution(), scriptInputs: [], ...config, ...structuredClone(entry.parameters ?? {}), source: entry.source };
}
export function filterScripts(entries, query, category) {
    const q = query.trim().toLowerCase();
    return entries.filter(e => (!category || e.category === category) && `${e.title} ${e.description} ${e.category}`.toLowerCase().includes(q));
}
export function readScripts(storage) {
    const data = JSON.parse(readSetting(storage, key) ?? '[]');
    if (!Array.isArray(data) || data.some(e => !e || typeof e.id !== 'string' || typeof e.title !== 'string' || typeof e.description !== 'string' || typeof e.source !== 'string' || !e.parameters || typeof e.parameters !== 'object'))
        throw Error('Invalid script library');
    return data;
}
export function storeScript(storage, entry) { storage.setItem(key, JSON.stringify([...readScripts(storage), entry])); }
export function deleteScript(storage, id) { storage.setItem(key, JSON.stringify(readScripts(storage).filter(e => e.id !== id))); }
// Portable data only. Import never executes source.
export function exportScript(entry, defaults = {}) {
    return {
        manifest: createExportManifest({ category: 'scripts', assetType: 'script', name: entry.title, source: { scriptId: entry.id }, files: [{ path: 'payload', encoding: 'JSON script definition' }] }),
        payload: { format: 'hannes-script', version: 1, title: entry.title, description: entry.description, source: entry.source, parameters: scriptPresetParameters(entry, defaults) },
    };
}
export function importScript(data, id) {
    if (data?.manifest) {
        if (!isHannesExportManifest(data.manifest) || data.manifest.category !== 'scripts' || data.manifest.assetType !== 'script')
            throw Error('This JSON is not a HANNES Script export.');
        data = data.payload;
    }
    if (!data || !['hannes-script', "terraforge-script"].includes(data.format) || data.version !== 1 || typeof data.title !== 'string' || !data.title.trim() || data.title.length > 200 || typeof data.description !== 'string' || data.description.length > 4000 || typeof data.source !== 'string' || data.source.length > 65536)
        throw Error('Invalid script file');
    const p = data.parameters;
    if (!p || typeof p !== 'object' || Array.isArray(p) || !['custom', 'legacy'].includes(p.scriptInputMode) || !Number.isInteger(p.scriptResolution) || p.scriptResolution < 16 || p.scriptResolution > 2048)
        throw Error('Invalid script configuration');
    const parameters = { source: data.source, scriptInputMode: p.scriptInputMode, scriptResolution: p.scriptResolution, resolutionMode: p.resolutionMode === "Custom" ? "Custom" : "Input", scriptInputs: normalizeScriptInputs(p.scriptInputs), scriptOutputs: normalizeScriptOutputs(p.scriptOutputs), scriptControls: normalizeScriptControls(p.scriptControls) };
    if (p.params !== undefined) {
        if (!p.params || typeof p.params !== 'object' || Array.isArray(p.params) || Object.entries(p.params).some(([k, v]) => ['__proto__', 'constructor', 'prototype'].includes(k) || !(typeof v === 'boolean' || typeof v === 'number' && Number.isFinite(v))))
            throw Error('Invalid script parameters');
        parameters.params = structuredClone(p.params);
    }
    return { id, title: data.title.trim(), description: data.description, category: 'My Scripts', source: data.source, parameters };
}
