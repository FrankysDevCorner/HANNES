import { addWindowClose } from '../../../shared/dialogs/window-close.js';
import { authoringParameterDefault } from "../../../project/terrain-resolution.js";
import { $, editorState } from '../../../app/state.js';
import { visibleGraph } from '../../../groups/group-navigation.js';
import { composerPorts, availableGrids, definition, editableGrids } from '../../../../engine/nodes/compositing/terrain-composer/definition.js';
import { commitGroupEdit } from '../../../groups/boundary.js';
import { render } from '../../../graph/node-view.js';
import { refreshInspector } from '../../inspector-refresh.js';
import { evaluate, runGraph } from '../../../evaluation/evaluate.js';
import { previewPixels } from '../../../evaluation/previews/preview.js';
import { applyTileDraft, resizeTileLayout, eligibleTileOutputs } from '../terrain-layout.js';
import { definitionForNode } from '../../../../engine/groups/group-authoring.js';
import { parameterControlSpec, normalizeParameterValue } from '../../parameters/parameter-controls.js';
export function openTerrainLayoutStudio(node) {
    const graph = visibleGraph(), draftParams = Object.fromEntries(definition.parameters.map(p => [p.id, node.parameters[p.id] ?? p.default]));
    const originalParams = { ...draftParams };
    let n = Number(draftParams.gridSize), ports = composerPorts(String(n)).map(p => p.id);
    const originalPorts = [...ports];
    const maxGrid = editableGrids(originalParams.gridSize).at(-1);
    let order = [...ports], selected = null, closed = false;
    const sources = new Map(), thumbnails = new Map();
    for (const p of composerPorts(maxGrid).map(p => p.id)) {
        const edge = graph.connections.find(e => e.to.node === node.id && e.to.input === p);
        const exposed = graph.inputs?.find(e => e.to.node === node.id && e.to.input === p);
        const source = edge && graph.nodes.find(v => v.id === edge.from.node);
        sources.set(p, { edge, exposed, label: source ? (source.title || source.type) : exposed ? `Group input: ${exposed.label || exposed.id}` : 'Unconnected' });
    }
    const assignments = new Map();
    const candidates = eligibleTileOutputs(graph, node.id, v => definitionForNode(v, editorState.groups));
    const effective = id => {
        const original = sources.get(id);
        if (!assignments.has(id))
            return original;
        const from = assignments.get(id);
        return from ? { edge: { from }, label: candidates.find(c => c.from.node === from.node && c.from.output === from.output)?.label || from.node } : { label: 'Unconnected' };
    };
    const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls)
        e.className = cls; if (text)
        e.textContent = text; return e; };
    const overlay = make('div', 'material-studio-overlay'), dialog = make('section', 'material-studio-dialog terrain-layout-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', 'Terrain Layout Studio');
    const header = make('header', 'material-studio-header');
    const close = () => { closed = true; clearTimeout(previewTimer); document.removeEventListener('keydown', onKey, true); overlay.remove(); launcher?.focus(); };
    const onKey = e => { if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
    }
    else if (e.ctrlKey || e.metaKey || !dialog.contains(e.target)) {
        e.stopImmediatePropagation();
    } };
    const launcher = document.activeElement;
    const cancel = make('button', '', 'Cancel');
    cancel.onclick = close;
    const summary = make('span');
    header.append(make('strong', '', 'Terrain Layout Studio'), summary);
    addWindowClose(header, cancel);
    const body = make('div', 'terrain-layout-body'), grid = make('div', 'terrain-layout-grid');
    const positions = composerPorts(maxGrid).map(p => p.id);
    grid.style.setProperty('--tile-columns', maxGrid);
    const cells = new Map();
    const workspace = make('div', 'terrain-layout-workspace'), scroll = make('div', 'terrain-layout-scroll');
    const preview = make('aside', 'terrain-layout-quick');
    const previewCanvas = make('canvas');
    previewCanvas.width = previewCanvas.height = 256;
    const previewStatus = make('p', 'hint', 'Preview pending');
    const settings = make('div', 'terrain-layout-settings'), warning = make('p', 'hint');
    preview.append(make('strong', '', 'Quick Preview'), previewCanvas, previewStatus, settings, warning);
    scroll.append(grid);
    workspace.append(scroll, preview);
    let previewTimer;
    function queuePreview() {
        clearTimeout(previewTimer);
        previewStatus.textContent = 'Updating preview';
        previewStatus.classList.add('hannes-local-busy');
        previewTimer = setTimeout(() => {
            if (closed)
                return;
            const ctx = previewCanvas.getContext('2d');
            ctx.clearRect(0, 0, 256, 256);
            try {
                const draft = { ...graph, connections: graph.connections.map(e => ({ ...e, to: { ...e.to } })), inputs: graph.inputs?.map(e => ({ ...e, to: { ...e.to } })) };
                draft.nodes = graph.nodes.map(v => v.id === node.id ? { ...v, parameters: { ...v.parameters } } : v);
                applyTileDraft(draft, node.id, ports, order, draftParams, assignments);
                const { result } = runGraph(draft, { outputNodeId: node.id, outputPort: 'heightmap' });
                const img = ctx.createImageData(256, 256);
                img.data.set(previewPixels(result, 256));
                ctx.putImageData(img, 0, 0);
                previewStatus.textContent = 'Composed heightmap · unapplied layout';
            }
            catch (error) {
                previewStatus.textContent = 'Preview unavailable · check tile inputs';
            }
            finally {
                previewStatus.classList.remove('hannes-local-busy');
            }
        }, 120);
    }
    const hint = make('p', 'hint', 'Drag or select two tiles to swap. Right-click a tile to assign an existing output. Apply to update the graph.');
    const footer = make('div', 'terrain-layout-footer');
    const reset = make('button', '', 'Reset Draft');
    reset.onclick = () => { Object.assign(draftParams, originalParams); n = Number(draftParams.gridSize); ports = [...originalPorts]; order = [...ports]; assignments.clear(); selected = null; warning.textContent = ''; syncControls(); draw(); queuePreview(); };
    const apply = make('button', '', 'Apply');
    apply.onclick = () => {
        if (visibleGraph() !== graph || !graph.nodes.includes(node)) {
            close();
            return;
        }
        if (changed()) {
            if (commitGroupEdit(() => applyTileDraft(graph, node.id, ports, order, draftParams, assignments)) === false)
                return;
            render();
            refreshInspector(node.id, $('node-properties'));
            evaluate();
        }
        close();
    };
    function swap(a, b) { if (!ports.includes(a) || !ports.includes(b))
        return; const i = ports.indexOf(a), j = ports.indexOf(b); [order[i], order[j]] = [order[j], order[i]]; selected = null; draw(); queuePreview(); }
    function draw() {
        grid.replaceChildren();
        cells.clear();
        positions.forEach(p => {
            const i = ports.indexOf(p);
            if (i < 0) {
                const tile = make('button', 'terrain-layout-tile inactive');
                tile.type = 'button';
                tile.disabled = true;
                tile.append(make('span', 'terrain-layout-position', p.toUpperCase()), make('div', 'terrain-layout-thumbnail', '—'));
                grid.append(tile);
                return;
            }
            const sourceId = order[i], source = effective(sourceId), tile = make('button', 'terrain-layout-tile');
            tile.type = 'button';
            tile.draggable = true;
            tile.classList.toggle('active', selected === p);
            tile.setAttribute('aria-pressed', String(selected === p));
            tile.title = `${p.toUpperCase()} · ${source.label}`;
            tile.append(make('span', 'terrain-layout-position', `R${Math.floor(i / n) + 1} C${i % n + 1}`));
            const image = make('div', 'terrain-layout-thumbnail');
            const thumb = source.edge && thumbnails.get(JSON.stringify(source.edge.from));
            if (thumb instanceof HTMLCanvasElement) {
                const c = make('canvas');
                c.width = thumb.width;
                c.height = thumb.height;
                c.getContext('2d').drawImage(thumb, 0, 0);
                image.append(c);
            }
            else
                image.textContent = thumb || (source.edge ? 'Preview pending' : source.label);
            tile.append(image, make('span', 'terrain-layout-name', source.label));
            tile.onclick = () => { if (selected === null) {
                selected = p;
                draw();
                cells.get(p)?.focus();
            }
            else {
                swap(selected, p);
                cells.get(p)?.focus();
            } };
            tile.oncontextmenu = e => { e.preventDefault(); selected = p; draw(); sourceSelect.focus(); };
            tile.ondragstart = e => { e.dataTransfer.setData('text/plain', p); e.dataTransfer.effectAllowed = 'move'; };
            tile.ondragover = e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; };
            tile.ondrop = e => { e.preventDefault(); swap(e.dataTransfer.getData('text/plain'), p); };
            grid.append(tile);
            cells.set(p, tile);
        });
        apply.disabled = !changed();
        syncSource();
    }
    const occupied = id => Boolean(effective(id)?.edge || effective(id)?.exposed);
    const changed = () => assignments.size > 0 || Object.keys(draftParams).some(k => draftParams[k] !== originalParams[k]) || order.some((p, i) => p !== originalPorts[i]);
    const controls = new Map();
    function syncControls() {
        summary.textContent = `${n} × ${n} · ${n * Number(draftParams.tileResolution)}² output`;
        for (const [id, { input, slider }] of controls) {
            input.value = draftParams[id];
            if (slider)
                slider.value = input.value;
            if (id === 'gridSize')
                for (const option of input.options)
                    option.disabled = !availableGrids(draftParams.tileResolution).includes(option.value);
        }
    }
    function changeSetting(p, value) {
        try {
            value = normalizeParameterValue(p, value);
            const next = { ...draftParams, [p.id]: value };
            if (!availableGrids(next.tileResolution).includes(String(next.gridSize)))
                throw new Error('Choose a compatible grid and tile resolution.');
            const nextPorts = composerPorts(next.gridSize).map(p => p.id);
            if (next.gridSize !== draftParams.gridSize) {
                order = resizeTileLayout(ports, order, nextPorts, occupied);
                ports = nextPorts;
                n = Number(next.gridSize);
                selected = null;
            }
            Object.assign(draftParams, next);
            warning.textContent = '';
            draw();
            queuePreview();
        }
        catch (error) {
            warning.textContent = error.message;
        }
        syncControls();
    }
    settings.append(make('strong', '', 'Composer Settings'));
    const sourcePanel = make('div', 'terrain-layout-settings'), sourceLabel = make('strong', '', 'Tile Source'), sourceSelect = make('select'), assign = make('button', '', 'Assign Output'), disconnect = make('button', '', 'Disconnect Tile');
    sourceSelect.setAttribute('aria-label', 'Existing heightmap output');
    const placeholder = make('option', '', 'Select existing output');
    placeholder.value = '';
    sourceSelect.append(placeholder);
    candidates.forEach((c, i) => { const option = make('option', '', c.label); option.value = String(i); sourceSelect.append(option); });
    sourcePanel.append(sourceLabel, sourceSelect, assign, disconnect);
    preview.append(sourcePanel);
    function syncSource() {
        const id = order[ports.indexOf(selected)], source = id && effective(id);
        sourceLabel.textContent = selected ? `Tile Source · ${selected.toUpperCase()}` : 'Tile Source · select a tile';
        sourceSelect.disabled = assign.disabled = !source || !!source.exposed;
        disconnect.disabled = !source?.edge || !!source.exposed;
    }
    function setSource(from) {
        const id = order[ports.indexOf(selected)];
        if (!id || effective(id).exposed)
            return;
        assignments.set(id, from);
        draw();
        queuePreview();
        if (from)
            loadSource(from);
    }
    assign.onclick = () => { if (sourceSelect.value !== '')
        setSource(candidates[Number(sourceSelect.value)].from); };
    disconnect.onclick = () => setSource(null);
    for (const p of definition.parameters) {
        const spec = parameterControlSpec(p), row = make('label', 'terrain-layout-setting'), input = make(p.type === 'enum' ? 'select' : 'input');
        row.append(make('span', '', p.label), input);
        let slider;
        if (p.type === 'enum') {
            for (const value of (p.id === 'gridSize' ? editableGrids(originalParams.gridSize) : p.options)) {
                const option = make('option', '', p.id === 'gridSize' ? `${value} × ${value}${value === '8' ? ' (legacy)' : ''}` : value);
                option.value = value;
                input.append(option);
            }
        }
        else {
            input.type = 'number';
            input.min = spec.min;
            input.max = spec.max;
            input.step = spec.step;
            slider = make('input');
            slider.type = 'range';
            slider.min = spec.sliderMin;
            slider.max = spec.sliderMax;
            slider.step = spec.sliderStep;
            slider.setAttribute('aria-label', p.label);
            slider.oninput = () => { input.value = slider.value; };
            slider.onchange = () => changeSetting(p, Number(slider.value));
            row.append(slider);
        }
        input.onchange = () => { if (input.validity.valid && input.value !== '')
            changeSetting(p, p.type === 'enum' ? input.value : Number(input.value));
        else
            syncControls(); };
        const reset = make('button', '', '↺');
        reset.type = 'button';
        reset.title = `Reset ${p.label}`;
        reset.onclick = () => changeSetting(p, authoringParameterDefault(node.type, p, draftParams));
        row.append(reset);
        settings.append(row);
        controls.set(p.id, { input, slider });
    }
    syncControls();
    reset.classList.add("hannes-dialog-auxiliary");
    apply.classList.add("hannes-action-primary");
    footer.append(reset, cancel, apply);
    body.append(hint, workspace);
    dialog.append(header, body, footer);
    overlay.append(dialog);
    document.body.append(overlay);
    document.addEventListener('keydown', onKey, true);
    overlay.addEventListener('pointerdown', e => { if (e.target === overlay)
        close(); });
    draw();
    queuePreview();
    cancel.focus();
    // Evaluate one source at a time, retaining only small thumbnails. Never dispatch
    // through the main preview scheduler, which would cancel the editor's own jobs.
    async function load() {
        for (const source of sources.values()) {
            if (source.edge)
                await loadSource(source.edge.from);
        }
    }
    async function loadSource(from) {
        const key = JSON.stringify(from);
        if (thumbnails.has(key))
            return;
        await new Promise(resolve => setTimeout(resolve, 0));
        if (closed || thumbnails.has(key))
            return;
        try {
            let outputId = '__terrain_layout_preview__';
            while (graph.nodes.some(v => v.id === outputId))
                outputId += '_';
            const expanded = graph;
            const previewGraph = { nodes: [...expanded.nodes, { id: outputId, type: 'output', parameters: {} }], connections: [...expanded.connections, { from: { ...from }, to: { node: outputId, input: 'heightmap' } }] };
            const { result } = runGraph(previewGraph, { outputNodeId: outputId });
            const canvas = make('canvas');
            canvas.width = canvas.height = 128;
            const ctx = canvas.getContext('2d'), img = ctx.createImageData(128, 128);
            img.data.set(previewPixels(result, 128));
            ctx.putImageData(img, 0, 0);
            thumbnails.set(key, canvas);
        }
        catch (error) {
            thumbnails.set(key, 'Preview unavailable');
        }
        // Update only the thumbnail, not the draggable elements during a drag.
        for (const [p, tile] of cells) {
            const source = effective(order[ports.indexOf(p)]);
            if (!source.edge || JSON.stringify(source.edge.from) !== key)
                continue;
            const image = tile.querySelector('.terrain-layout-thumbnail'), thumb = thumbnails.get(key);
            if (image) {
                image.replaceChildren();
                if (thumb instanceof HTMLCanvasElement) {
                    const c = make('canvas');
                    c.width = c.height = 128;
                    c.getContext('2d').drawImage(thumb, 0, 0);
                    image.append(c);
                }
                else
                    image.textContent = thumb;
            }
        }
    }
    load();
}
