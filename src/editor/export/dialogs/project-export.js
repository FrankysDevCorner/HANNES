import { addWindowClose } from '../../shared/dialogs/window-close.js';
import { openGodotExportDialog } from "../godot/export.js";
import { exportField } from "./export-field.js";
import { pbrExportImage } from "../materials/pbr-export-maps.js";
import { upstreamNodeIds } from "../shared/export-scope.js";
import { evaluateNormalGenerator } from "../../shared/normal-map-preview.js";
import { expandGroups } from "../../../engine/groups/groups.js";
import { evaluateGraph, isPreviewTarget } from "../../../engine/core/graph.js";
import { defs, editorState } from "../../app/state.js";
import { setMessage } from "../../graph/model.js";
import { visibleGraph } from "../../groups/group-navigation.js";
import { heightmapToRgba } from "../heightmaps/heightmap-export.js";
import { heightNormalRgba } from "../materials/pbr-package.js";
import { evaluateScalarMapGenerator, grayscaleMapRgba } from "../materials/scalar-maps.js";
import { evaluateSelectedMaterial } from "../materials/selected-source.js";
import { exportUnifiedTerrain } from "../packages/unified-terrain.js";
/** Explicit sources and channels for the project package. No implicit last-node wins. */
export function openProjectExportDialog(nodeId, portId) {
    let graph;
    try {
        graph = expandGroups(visibleGraph(), editorState.groups);
    }
    catch (error) {
        return setMessage(`Export failed: ${error.message}`, true);
    }
    const output = graph.nodes.find(node => node.id === nodeId);
    if (!isPreviewTarget(output))
        return setMessage("Project export is only available on Terrain Output nodes.", true);
    const incomingFor = input => graph.connections.find(edge => edge.to?.node === nodeId && edge.to?.input === input);
    const heightEdge = incomingFor("heightmap");
    if (!heightEdge && ["output", "terrain-output-material"].includes(output.type))
        return setMessage("Connect a Heightmap to Terrain Output before exporting.", true);
    const connectedSource = heightEdge ? { nodeId: heightEdge.from.node, portId: heightEdge.from.output, label: `${graph.nodes.find(n => n.id === heightEdge.from.node)?.title || heightEdge.from.node} · ${heightEdge.from.output}` } : null;
    const upstream = upstreamNodeIds(graph, nodeId);
    function candidates(input, type) {
        const direct = incomingFor(input);
        const choices = [];
        for (const node of graph.nodes) {
            if (!upstream.has(node.id) || node.id === nodeId)
                continue;
            if (node.type !== type)
                continue;
            choices.push({ nodeId: node.id, label: `${node.title || defs.get(node.type)?.label || node.type} (${node.id})` });
        }
        // The connected node is the default, but upstream alternatives remain selectable.
        return { choices, direct: direct?.from.node ?? null };
    }
    const normalSources = candidates("normal", "normal-map-generator");
    const bumpSources = candidates("bump", "bump-map-generator");
    const roughnessSources = candidates("roughness", "roughness-map-generator");
    const albedoEdge = incomingFor("albedo") ?? incomingFor("material");
    const albedoSources = [];
    for (const node of graph.nodes) {
        if (!upstream.has(node.id) || node.id === nodeId)
            continue;
        const def = defs.get(node.type);
        for (const port of def?.outputs ?? [])
            if (port.type === "material" || port.type === "heightmap")
                albedoSources.push({ nodeId: node.id, portId: port.id, label: `${node.title || def.label || node.type} (${node.id}) · ${port.label || port.id}` });
    }
    const overlay = document.createElement("div");
    overlay.className = "hannes-export-overlay";
    overlay.setAttribute("role", "presentation");
    const panel = document.createElement("section");
    panel.className = "hannes-export-dialog";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", "Project export");
    const heading = document.createElement("h2");
    heading.textContent = "Project Export";
    const content = document.createElement("div");
    content.className = "hannes-export-body";
    panel.append(heading, content);
    const info = document.createElement("p");
    info.textContent = "Height drives the preview. Optional map inputs supply export channels; unconnected maps may be derived from Height. Only connected upstream branches are listed.";
    content.append(info);
    const sourceGrid = document.createElement("div");
    sourceGrid.className = "hannes-export-source-grid";
    content.append(sourceGrid);
    const field = (label, control) => sourceGrid.append(exportField(label, control));
    const name = document.createElement("input");
    name.value = "Terrain";
    name.maxLength = 80;
    field("Package name", name);
    const height = document.createElement("select");
    const fixedHeight = connectedSource ?? { nodeId, portId: "heightmap", label: "Terrain Output · Heightmap" };
    const option = document.createElement("option");
    option.value = `${fixedHeight.nodeId}::${fixedHeight.portId}`;
    option.textContent = fixedHeight.label;
    height.append(option);
    height.disabled = true;
    field("Connected Height source", height);
    const normal = document.createElement("select");
    const generated = document.createElement("option");
    generated.value = "derived";
    generated.textContent = "Generate from selected Height";
    normal.append(generated);
    for (const item of normalSources.choices) {
        const option = document.createElement("option");
        option.value = item.nodeId;
        option.textContent = item.label;
        normal.append(option);
    }
    if (normalSources.direct && normalSources.choices.some(x => x.nodeId === normalSources.direct))
        normal.value = normalSources.direct;
    field("Normal source", normal);
    function mapSource(label, sources, fallbackLabel) {
        const select = document.createElement("select");
        const fallback = document.createElement("option");
        fallback.value = "derived";
        fallback.textContent = fallbackLabel;
        select.append(fallback);
        for (const item of sources.choices) {
            const option = document.createElement("option");
            option.value = item.nodeId;
            option.textContent = item.label;
            select.append(option);
        }
        if (sources.direct && sources.choices.some(x => x.nodeId === sources.direct))
            select.value = sources.direct;
        field(label, select);
        return select;
    }
    const bump = mapSource("Bump source", bumpSources, "Generate from selected Height");
    const roughness = mapSource("Roughness source", roughnessSources, "Blend selected Height material layers");
    const albedo = document.createElement("select");
    const albedoFallback = document.createElement("option");
    albedoFallback.value = "derived";
    albedoFallback.textContent = "Material layers on Height";
    albedo.append(albedoFallback);
    for (const item of albedoSources) {
        const option = document.createElement("option");
        option.value = `${item.nodeId}::${item.portId}`;
        option.textContent = item.label;
        albedo.append(option);
    }
    if (albedoEdge)
        albedo.value = `${albedoEdge.from.node}::${albedoEdge.from.output}`;
    field("Albedo source", albedo);
    const previewNames = ["Height", "Normal", "Bump", "Roughness", "Albedo"];
    const sourceRows = [...sourceGrid.children];
    const previewControls = { Height: height, Normal: normal, Bump: bump, Roughness: roughness, Albedo: albedo };
    const previewCards = {};
    for (const [i, channel] of previewNames.entries()) {
        const card = document.createElement("div");
        card.className = "hannes-export-preview-card";
        const canvas = document.createElement("canvas");
        canvas.width = 144;
        canvas.height = 144;
        canvas.title = `Enlarge ${channel} preview`;
        canvas.setAttribute("aria-label", `${channel} export preview`);
        const status = document.createElement("span");
        status.textContent = "Waiting";
        card.append(canvas, status);
        sourceRows[i].after(card);
        previewCards[channel] = { canvas, status, card };
    }
    const previewVersions = {};
    const drawPreview = (channel, map, label) => {
        const { canvas, status, card } = previewCards[channel];
        const context = canvas.getContext("2d");
        context.clearRect(0, 0, canvas.width, canvas.height);
        if (!map) {
            status.textContent = label || "No data";
            card.classList.add("hannes-preview-error");
            return;
        }
        card.classList.remove("hannes-preview-error");
        const scratch = document.createElement("canvas");
        scratch.width = map.width;
        scratch.height = map.height;
        const ctx = scratch.getContext("2d");
        const image = ctx.createImageData(map.width, map.height);
        image.data.set(map.rgba);
        ctx.putImageData(image, 0, 0);
        context.drawImage(scratch, 0, 0, canvas.width, canvas.height);
        status.textContent = `${map.width} × ${map.height} · Ready`;
        canvas.onclick = () => {
            const viewer = document.createElement("div");
            viewer.className = "hannes-export-preview-zoom";
            const large = document.createElement("canvas");
            large.width = map.width;
            large.height = map.height;
            large.getContext("2d").drawImage(scratch, 0, 0);
            viewer.append(large);
            viewer.onclick = () => viewer.remove();
            document.body.append(viewer);
        };
    };
    const updatePreview = channel => {
        const version = previewVersions[channel] = (previewVersions[channel] || 0) + 1;
        const card = previewCards[channel];
        card.status.textContent = "Rendering";
        // Schedule work after the dialog paints; previews are computed only on source changes.
        setTimeout(() => {
            if (!overlay.isConnected || version !== previewVersions[channel])
                return;
            try {
                const heightResult = evaluateGraph({ nodes: [...graph.nodes, { id: "__preview_height__", type: "output", parameters: {} }], connections: [...graph.connections, { from: { node: fixedHeight.nodeId, output: fixedHeight.portId }, to: { node: "__preview_height__", input: "heightmap" } }] }, { outputNodeId: "__preview_height__" }).result;
                if (!heightResult)
                    throw new Error("No heightmap");
                const selected = albedo.value === "derived" ? null : albedo.value;
                const source = selected ? evaluateSelectedMaterial(graph, { node: fixedHeight.nodeId, output: fixedHeight.portId }, selected, true) : heightResult;
                let map;
                if (channel === "Height")
                    map = { width: heightResult.width, height: heightResult.height, rgba: heightmapToRgba(heightResult) };
                if (channel === "Albedo")
                    map = pbrExportImage(source, "albedo");
                if (channel === "Normal")
                    map = normal.value === "derived" ? { width: heightResult.width, height: heightResult.height, rgba: heightNormalRgba(heightResult) } : evaluateNormalGenerator(normal.value, graph);
                if (channel === "Bump")
                    map = bump.value === "derived" ? { width: heightResult.width, height: heightResult.height, rgba: grayscaleMapRgba(heightResult) } : evaluateScalarMapGenerator(bump.value, "bumpMap", graph);
                if (channel === "Roughness")
                    map = roughness.value === "derived" ? pbrExportImage(source, "roughness") : evaluateScalarMapGenerator(roughness.value, "roughnessMap", graph);
                drawPreview(channel, map, map ? null : "No exportable map");
            }
            catch (error) {
                drawPreview(channel, null, error.message);
            }
        }, 0);
    };
    for (const channel of previewNames)
        previewControls[channel].addEventListener("change", () => updatePreview(channel));
    // One initial render per channel; the per-channel update token is independent.
    for (const channel of previewNames)
        updatePreview(channel);
    const enabled = {};
    for (const channel of ["Height", "Albedo", "Normal", "Bump", "Roughness"]) {
        const label = document.createElement("label");
        label.className = "hannes-export-check";
        const check = document.createElement("input");
        check.type = "checkbox";
        check.checked = true;
        enabled[channel] = check;
        label.append(check, document.createTextNode(` ${channel}`));
        content.append(label);
        check.addEventListener("change", () => { previewCards[channel].card.classList.toggle("hannes-preview-disabled", !check.checked); });
    }
    // Only explicitly selected channels are exported; no secondary package flags.
    const buttons = document.createElement("div");
    buttons.className = "hannes-export-buttons";
    const cancel = document.createElement("button");
    cancel.textContent = "Cancel";
    cancel.type = "button";
    const submit = document.createElement("button");
    submit.textContent = "Export";
    submit.type = "button";
    submit.classList.add("hannes-action-primary");
    buttons.append(cancel, submit);
    const godot = document.createElement("button");
    godot.type = "button";
    godot.textContent = "Export for Godot";
    godot.onclick = () => { close(); openGodotExportDialog(nodeId); };
    buttons.prepend(godot);
    panel.append(buttons);
    overlay.append(panel);
    const close = () => { document.removeEventListener("keydown", onKey); overlay.remove(); };
    const onKey = event => { if (event.key === "Escape")
        close(); };
    document.addEventListener("keydown", onKey);
    overlay.addEventListener("click", event => { if (event.target === overlay)
        close(); });
    cancel.onclick = close;
    addWindowClose(heading, cancel);
    submit.onclick = () => {
        const selected = fixedHeight;
        if (!selected || !Object.values(enabled).some(check => check.checked)) {
            setMessage("Select a valid source and at least one map.", true);
            return;
        }
        const options = {
            stem: name.value.trim().replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 80) || "Terrain",
            channels: Object.fromEntries(Object.entries(enabled).map(([key, check]) => [key, check.checked])),
            normalNodeId: normal.value === "derived" ? null : normal.value,
            bumpNodeId: bump.value === "derived" ? null : bump.value,
            roughnessNodeId: roughness.value === "derived" ? null : roughness.value,
            albedoSource: albedo.value === "derived" ? null : albedo.value,
            terrainOutputNodeId: nodeId,
            sourceGraph: graph,
        };
        close();
        exportUnifiedTerrain(selected.nodeId, selected.portId, options);
    };
    document.body.append(overlay);
    name.focus();
}
