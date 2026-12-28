import { registerWindow, draftDismiss } from '../../../shared/dialogs/window-stack.js';
import { libraryConfirm, libraryDialog } from '../../../shared/dialogs/form-dialog.js';
import { addWindowClose } from '../../../shared/dialogs/window-close.js';
import { planWorldInputMigration, disconnectedWorldTiles } from "../../../../engine/core/dynamic-inputs.js";
import { readStudioSettings, serializeStudioSettings } from '../world-studio-settings.js';
import { randomWorldLayout } from '../../../../engine/nodes/compositing/world/random-layout.js';
import { composeWorld } from '../../../../engine/nodes/compositing/world/implementation.js';
import { defaultWorldRules } from '../../../../engine/nodes/compositing/world/tile-evaluation.js';
import { readWorldLayout, paintWorld, resizeWorldLayout } from '../../../../engine/nodes/compositing/world/layout.js';
import { worldBrushes, brushColor } from '../world-brushes.js';
import { definitionForNode } from '../../../../engine/groups/group-authoring.js';
import { editorState } from '../../../app/state.js';
import { visibleGraph } from '../../../groups/group-navigation.js';
import { render } from '../../../graph/node-view.js';
import { showProperties } from '../../../graph/selection.js';
import { evaluate } from '../../../evaluation/evaluate.js';
import { commitGroupEdit } from '../../../groups/boundary.js';
import { worldDimensions, worldResolutions, worldTileSizes, availableWorldTileSizes } from '../../../../engine/nodes/compositing/world/definition.js';
export function openWorldStudio(initialNode) {
    if (!initialNode || initialNode.type !== 'world')
        return;
    if (document.querySelector('.world-studio-overlay'))
        return;
    const graph = visibleGraph(), launcher = document.activeElement;
    const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls)
        el.className = cls; if (text)
        el.textContent = text; return el; };
    const overlay = make('div', 'material-studio-overlay world-studio-overlay');
    const dialog = make('section', 'material-studio-dialog world-studio-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', 'World Studio');
    const header = make('header', 'material-studio-header'), closeButton = make('button', '', 'Cancel');
    let releaseWindow;
    const close = () => { releaseWindow(); overlay.remove(); };
    let initialDraft;
    const draftSnapshot = () => JSON.stringify([resolution.value, tileSize.value, blend.value, layout, settingsSnapshot()]);
    const dirty = () => initialDraft !== undefined && draftSnapshot() !== initialDraft;
    const dismissWindow = draftDismiss(dirty, close);
    closeButton.onclick = dismissWindow;
    const worldSummary = make('span', 'world-studio-summary');
    header.append(make('strong', '', 'World Studio'), worldSummary);
    if (!editorState.activeGroupId && !Array.isArray(initialNode.parameters.worldInputs)) {
        const migrate = make('button', '', 'Convert to wired inputs');
        header.append(migrate);
        migrate.onclick = async () => {
            try {
                if (!await libraryConfirm('Convert world inputs', 'Convert saved painted sources to visible connections? Unsaved studio changes will be discarded.', 'Convert'))
                    return;
                if (!overlay.isConnected || visibleGraph() !== graph || !graph.nodes.includes(initialNode)) return;
                const plan = planWorldInputMigration(initialNode, Object.values(readWorldLayout(initialNode.parameters.worldLayout)), worldBrushes(graph, initialNode.id, editorState.groups, n => definitionForNode(n, editorState.groups)));
                commitGroupEdit(() => { initialNode.parameters.worldInputs = plan.ids; graph.connections.push(...plan.connections); });
                close();
                render();
                evaluate();
            }
            catch (e) {
                await libraryDialog("World Studio", [], "OK", e.message);
            }
        };
    }
    const body = make('div', 'world-studio-body'), workspace = make('div', 'world-studio-workspace');
    const left = make('aside', 'world-studio-sources'), center = make('div', 'world-studio-center'), right = make('aside', 'world-studio-settings');
    const resolution = make('select'), tileSize = make('select'), grid = { get value() { return String(Number(resolution.value) / Number(tileSize.value)); } }, canvas = make('canvas'), apply = make('button', '', 'Apply');
    resolution.setAttribute('aria-label', 'Heightmap resolution (px)');
    tileSize.setAttribute('aria-label', 'Tile resolution (px)');
    resolution.title = 'Pixel dimensions of the complete heightmap. Set its size in metres in HANNES Settings → Game.';
    tileSize.title = 'Pixel dimensions of one tile. Smaller tiles create more cells in the grid.';
    canvas.width = canvas.height = 512;
    canvas.setAttribute('aria-label', 'Paintable world grid');
    const option = (value, label) => { const o = make('option', '', label); o.value = value; return o; };
    for (const r of worldResolutions)
        resolution.append(option(r, `${r} × ${r}`));
    for (const t of worldTileSizes)
        tileSize.append(option(t, `${t} × ${t}`));
    let brushLabel = '';
    let node = null, layout = {}, brush = null, erasing = false, drawing = false, last = null, undo = [];
    const library = make('div', 'world-brush-library'), tools = make('div', 'world-paint-tools'), paint = make('button', '', 'Paint'), erase = make('button', '', 'Erase'), back = make('button', '', 'Undo'), radius = make('input'), brushInfo = make('p', 'hint');
    radius.type = 'range';
    radius.min = 0;
    radius.max = 8;
    radius.value = 0;
    radius.setAttribute('aria-label', 'Brush radius');
    const variation = make('div', 'world-parameter-list'), preview = make('canvas'), previewStatus = make('p', 'hint');
    preview.width = preview.height = 512;
    preview.setAttribute('aria-label', 'World heightmap preview');
    preview.hidden = true;
    const layoutTab = make('button', '', 'Layout'), previewTab = make('button', '', 'Preview'), tabs = make('div', 'world-view-tools'), toolbar = make('div', 'world-studio-toolbar');
    function showView(isPreview) { canvas.hidden = isPreview; preview.hidden = !isPreview; tools.hidden = isPreview; generationTools.hidden = isPreview; layoutTab.classList.toggle('active', !isPreview); previewTab.classList.toggle('active', isPreview); layoutTab.setAttribute('aria-pressed', String(!isPreview)); previewTab.setAttribute('aria-pressed', String(isPreview)); }
    layoutTab.onclick = () => showView(false);
    tabs.append(layoutTab, previewTab);
    const blend = make('input');
    blend.type = 'range';
    blend.min = 0;
    blend.max = 50;
    blend.value = 20;
    blend.setAttribute('aria-label', 'Blend Width');
    blend.title = 'Blend width: 0–50%';

    previewTab.onclick = async () => { previewTab.disabled = true; previewTab.classList.add("hannes-world-calculating"); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); try {
        if (!overlay.isConnected)
            return;
        const r = composeWorld({ worldResolution: resolution.value, worldGrid: grid.value, worldBlend: Number(blend.value), worldLayout: JSON.stringify(resizeWorldLayout(layout, Number(grid.value))), worldInputs: node.parameters.worldInputs }, { graph, groups: editorState.groups, worldId: node.id });
        const ctx = preview.getContext('2d'), im = ctx.createImageData(512, 512);
        for (let y = 0; y < 512; y++)
            for (let x = 0; x < 512; x++) {
                const v = Math.round(255 * Math.max(0, Math.min(1, r.data[Math.floor(y * r.height / 512) * r.width + Math.floor(x * r.width / 512)]))), k = (y * 512 + x) * 4;
                im.data[k] = im.data[k + 1] = im.data[k + 2] = v;
                im.data[k + 3] = 255;
            }
        ctx.putImageData(im, 0, 0);
        showView(true);
        previewStatus.hidden = true;
        preview.title = `World ${r.width} × ${r.height} · ${r.metadata.paintedTiles} painted tiles`;
    }
    catch (e) {
        previewStatus.hidden = false;
        previewStatus.textContent = e.message;
    }
    finally {
        previewTab.disabled = false;
        previewTab.classList.remove("hannes-world-calculating");
    } };
    function showRules() {
        variation.replaceChildren();
        if (!brush) {
            variation.append(make('p', 'hint', 'Select a terrain source.'));
            return;
        }
        const source = graph.nodes.find(n => n.id === brush.node);
        const specs = (definitionForNode(source, editorState.groups).parameters ?? []).filter(s => ['integer', 'number'].includes(s.type) && s.id !== 'resolution');
        const store = rules => { brush = { ...brush, rules }; savedRules.set(sourceKey(brush), rules); update(); };
        variation.append(make('p', 'hint', brushLabel || source.title || source.id));
        for (const spec of specs) {
            const rule = brush.rules?.[spec.id];
            if (!rule)
                continue;
            const row = make('div', 'world-parameter-card'), heading = make('div', 'world-field-row'), remove = make('button', '', '×'), mode = make('select'), start = make('input'), step = make('input');
            remove.setAttribute('aria-label', `Remove ${spec.label}`);
            remove.onclick = () => { const rules = { ...brush.rules }; delete rules[spec.id]; store(rules); showRules(); };
            heading.append(make('strong', '', spec.label), remove);
            for (const m of ['fixed', 'increment', 'random'])
                mode.append(option(m, m[0].toUpperCase() + m.slice(1)));
            mode.value = rule.mode;
            start.type = step.type = 'number';
            start.step = step.step = 'any';
            start.value = rule.start;
            step.value = rule.mode === 'random' ? rule.end : rule.step ?? 1;
            const save = () => store({ ...brush.rules, [spec.id]: { mode: mode.value, start: Number(start.value), step: Number(step.value), end: Number(step.value), seed: Number(randomSeed.value) } });
            mode.onchange = () => { if (mode.value === 'random')
                step.value = spec.max ?? 2147483647;
            else
                step.value = 1; save(); showRules(); };
            start.onchange = step.onchange = save;
            row.append(heading, mode, field(mode.value === 'random' ? 'Minimum' : mode.value === 'increment' ? 'Start' : 'Value', start));
            if (mode.value !== 'fixed')
                row.append(field(mode.value === 'random' ? 'Maximum' : 'Step', step));
            variation.append(row);
        }
        const picker = make('select'), add = make('button', '', 'Add');
        picker.append(option('', 'Select parameter'));
        for (const spec of specs.filter(s => !brush.rules?.[s.id]))
            picker.append(option(spec.id, spec.label));
        add.disabled = true;
        picker.onchange = () => add.disabled = !picker.value;
        add.onclick = () => { const spec = specs.find(s => s.id === picker.value); if (!spec)
            return; store({ ...brush.rules, [spec.id]: { mode: 'fixed', start: source.parameters?.[spec.id] ?? spec.default, step: 1, end: spec.max ?? 1, seed: Number(randomSeed.value) } }); showRules(); };
        const controls = make('div', 'world-field-row');
        controls.append(picker, add);
        variation.append(controls);
    }
    function field(label, input) { const wrap = make('label', 'world-field'); wrap.append(make('span', '', label), input); return wrap; }
    function rangeField(label, slider, defaultValue, onChange = () => {}) {
        const wrap = make('div', 'world-range-field');
        const number = make('input'), reset = make('button', 'property-reset', '↺');
        number.type = 'number';
        number.min = slider.min; number.max = slider.max; number.step = '1';
        number.setAttribute('aria-label', label + ' value');
        reset.type = 'button'; reset.title = 'Reset ' + label; reset.setAttribute('aria-label', reset.title);
        const sync = () => { number.value = slider.value; };
        slider.addEventListener('input', () => { sync(); onChange(); });
        number.addEventListener('change', () => {
            if (number.value.trim() && Number.isFinite(Number(number.value))) slider.value = number.value;
            sync(); onChange();
        });
        reset.onclick = () => { slider.value = defaultValue; sync(); onChange(); };
        wrap.append(make('span', '', label), slider, number, reset);
        sync();
        return { wrap, sync };
    }
    const brushRange = rangeField('Brush Radius', radius, 0);
    const blendRange = rangeField('Blend Width (%)', blend, 20, update);
    const randomPanel = make('div'), randomSeed = make('input'), regionCount = make('input'), randomButton = make('button', '', 'Random World'), randomStatus = make('p', 'hint');
    randomSeed.type = regionCount.type = 'number';
    randomSeed.value = String(freshSeed());
    regionCount.value = 8;
    regionCount.min = 1;
    regionCount.max = 128;
    regionCount.required = true;
    regionCount.step = 1;
    const randomEntries = [], savedRules = new Map();
    function freshSeed() { return crypto.getRandomValues(new Uint32Array(1))[0]; }
    function rulesFor(source) { return savedRules.get(sourceKey(source)) ?? defaultWorldRules(graph, editorState.groups, source, Number(randomSeed.value)); }
    const sourceKey = s => JSON.stringify([s.node, s.output]);
    randomPanel.append(make('strong', '', 'Random Generation'), field('Region Count', regionCount));
    randomButton.onclick = () => { try {
        const seed = freshSeed();
        const next = randomWorldLayout(Number(grid.value), randomEntries.filter(e => e.enabled).map(({ source, weight }) => ({ source: { ...source, variationSeed: seed, rules: Object.fromEntries(Object.entries(rulesFor(source)).map(([id, r]) => [id, { ...r, seed }])) }, weight: Number(weight.value) })), seed, Number(regionCount.value), layout, false);
        undo.push(structuredClone(layout));
        if (undo.length > 40)
            undo.shift();
        layout = next;
        randomSeed.value = String(freshSeed());
        update();
        randomStatus.hidden = true;
        randomButton.title = `Last generated seed: ${seed}`;
    }
    catch (e) {
        randomStatus.hidden = false;
        randomStatus.textContent = e.message;
    } };
    function refreshLibrary() {
        randomEntries.length = 0;
        savedRules.clear();
        randomStatus.textContent = '';
        library.replaceChildren();
        brush = null;
        showRules();
        const sources = node ? worldBrushes(graph, node.id, editorState.groups, n => definitionForNode(n, editorState.groups)) : [];
        const cards = new Map();
        const persisted = new Map(readStudioSettings(node?.parameters.worldStudioSettings).outputs.map(e => [sourceKey(e), e]));
        for (const c of sources) {
            const sourceNode = graph.nodes.find(n => n.id === c.from.node);
            let card = cards.get(c.from.node);
            if (!card) {
                card = make('div', 'world-node-card');
                card.style.setProperty('--node-color', brushColor(c.from));
                const heading = make('strong', 'world-node-heading', sourceNode.title || definitionForNode(sourceNode, editorState.groups).label || sourceNode.type);
                heading.title = `${heading.textContent} (${sourceNode.id})`;
                card.append(heading);
                cards.set(c.from.node, card);
                library.append(card);
            }
            const output = definitionForNode(sourceNode, editorState.groups).outputs.find(p => p.id === c.from.output);
            const row = make('div', 'world-output-row');
            row.style.setProperty('--brush-color', brushColor(c.from));
            const weight = make('input');
            weight.type = 'number';
            weight.min = 0;
            weight.max = 100;
            const prior = persisted.get(sourceKey(c.from));
            weight.value = prior?.weight ?? 1;
            if (prior?.rules)
                savedRules.set(sourceKey(c.from), prior.rules);
            weight.title = 'Relative Random World weight';
            weight.setAttribute('aria-label', `${c.label} weight`);
            const include = make('button', 'world-output-port');
            include.type = 'button';
            include.setAttribute('aria-label', `Include ${c.label} in Random World`);
            include.setAttribute('aria-pressed', String(prior?.enabled ?? true));
            include.title = 'Toggle inclusion in Random World';
            const entry = { source: c.from, weight, include, enabled: prior?.enabled ?? true };
            weight.hidden = weight.disabled = !entry.enabled;
            include.onclick = () => { entry.enabled = !entry.enabled; include.setAttribute('aria-pressed', String(entry.enabled)); weight.hidden = !entry.enabled; weight.disabled = !entry.enabled; update(); };
            weight.oninput = update;
            const b = make('button', 'world-output-name', output?.label || c.from.output);
            b.type = 'button';
            b.title = `Paint with ${c.label}`;
            b.setAttribute('aria-pressed', 'false');
            b.onclick = () => { brush = { ...c.from, variationSeed: Number(randomSeed.value), rules: rulesFor(c.from) }; brushLabel = c.label; showRules(); erasing = false; for (const e of randomEntries) {
                e.button.classList.toggle('active', e.button === b);
                e.button.setAttribute('aria-pressed', String(e.button === b));
            } update(); };
            entry.button = b;
            randomEntries.push(entry);
            row.append(include, b, weight);
            card.append(row);
        }
        if (randomEntries.length)
            randomEntries[0].button.click();
        else
            library.append(make('p', 'hint', 'No compatible terrain sources.'));
    }
    paint.onclick = () => { if (!brush)
        randomEntries[0]?.button.click(); erasing = false; update(); };
    erase.onclick = () => { erasing = true; update(); };
    back.onclick = () => { if (undo.length) {
        layout = undo.pop();
        update();
    } };
    tools.append(paint, erase, back, brushRange.wrap);
    canvas.style.touchAction = 'none';
    function point(e) { const r = canvas.getBoundingClientRect(), g = Number(grid.value); return [Math.max(0, Math.min(g - 1, Math.floor((e.clientX - r.left) / r.width * g))), Math.max(0, Math.min(g - 1, Math.floor((e.clientY - r.top) / r.height * g)))]; }
    function stroke(e) { const p = point(e), a = last ?? p, steps = Math.max(Math.abs(p[0] - a[0]), Math.abs(p[1] - a[1]), 1); for (let i = 0; i <= steps; i++)
        paintWorld(layout, Number(grid.value), Math.round(a[0] + (p[0] - a[0]) * i / steps), Math.round(a[1] + (p[1] - a[1]) * i / steps), Number(radius.value), erasing ? null : brush); last = p; update(); }
    canvas.onpointerdown = e => { if (!node || (!brush && !erasing) || e.button !== 0)
        return; undo.push(structuredClone(layout)); if (undo.length > 40)
        undo.shift(); drawing = true; last = null; e.preventDefault(); stroke(e); if (canvas.setPointerCapture)
        try {
            canvas.setPointerCapture(e.pointerId);
        }
        catch { } ; };
    canvas.onpointermove = e => { if (drawing)
        stroke(e); };
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = () => { drawing = false; last = null; };
    function update() {
        showView(false);
        previewStatus.hidden = true;
        previewStatus.textContent = '';
        randomStatus.hidden = true;
        const valid = availableWorldTileSizes(resolution.value);
        for (const o of tileSize.options)
            o.disabled = !valid.includes(o.value);
        if (!valid.includes(tileSize.value))
            tileSize.value = valid.reduce((a, b) => Math.abs(Number(a) - Number(tileSize.value)) <= Math.abs(Number(b) - Number(tileSize.value)) ? a : b);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#111a22';
        ctx.fillRect(0, 0, 512, 512);
        randomButton.disabled = !node || !randomEntries.some(e => e.enabled && Number(e.weight.value) > 0);
        if (!node) {
            worldSummary.textContent = 'Create a World to begin.';
            apply.disabled = resolution.disabled = tileSize.disabled = true;
            return;
        }
        resolution.disabled = tileSize.disabled = false;
        const d = worldDimensions(resolution.value, grid.value);
        const cell = 512 / d.grid;
        for (const [key, source] of Object.entries(layout)) {
            const [x, y] = key.split(',').map(Number);
            if (x >= d.grid || y >= d.grid)
                continue;
            ctx.fillStyle = brushColor(source);
            ctx.fillRect(x * cell, y * cell, cell, cell);
        }
        ctx.strokeStyle = '#405565';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i <= d.grid; i++) {
            const p = i * 512 / d.grid + .5;
            ctx.moveTo(p, 0);
            ctx.lineTo(p, 512);
            ctx.moveTo(0, p);
            ctx.lineTo(512, p);
        }
        ctx.stroke();
        worldSummary.textContent = `${d.grid} × ${d.grid} tiles · ${d.size} × ${d.size} px`;
        worldSummary.title = canvas.title = `${d.count.toLocaleString('en-US')} tiles (${d.grid} × ${d.grid}) · ${d.tile} × ${d.tile} px per tile · ${d.size} × ${d.size} output`;
        brushInfo.textContent = erasing ? 'Eraser' : brush ? `Painting: ${brushLabel || brush.node}` : 'Select a terrain source';
        paint.title = brushInfo.textContent;
        paint.disabled = !brush;
        paint.classList.toggle('active', !erasing && !!brush);
        erase.classList.toggle('active', erasing);
        paint.setAttribute('aria-pressed', String(!erasing && !!brush));
        erase.setAttribute('aria-pressed', String(erasing));
        back.disabled = !undo.length;
        apply.disabled = !(node.parameters.worldInputs ?? []).some(id => !graph.connections.some(e => e.to.node === node.id && e.to.input === id)) && !disconnectedWorldTiles(graph, node, layout).length && node.parameters.worldResolution === resolution.value && node.parameters.worldGrid === grid.value && Number(node.parameters.worldBlend ?? 20) === Number(blend.value) && JSON.stringify(layout) === (node.parameters.worldLayout ?? '{}') && settingsSnapshot() === initialSettings;
    }
    let initialSettings;
    const settingsSnapshot = () => serializeStudioSettings(regionCount.value, randomEntries, savedRules);
    regionCount.oninput = update;
    function load(id) { node = graph.nodes.find(n => n.type === 'world' && n.id === id) || null; resolution.value = node?.parameters.worldResolution ?? '4096'; tileSize.value = String(Number(resolution.value) / Number(node?.parameters.worldGrid ?? '8')); blend.value = node?.parameters.worldBlend ?? 20; blendRange.sync(); layout = readWorldLayout(node?.parameters.worldLayout); undo = []; erasing = false; regionCount.value = readStudioSettings(node?.parameters.worldStudioSettings).regionCount; refreshLibrary(); initialSettings = settingsSnapshot(); update(); initialDraft = draftSnapshot(); }
    resolution.onchange = tileSize.onchange = update;
    apply.onclick = async () => { if (!node || !graph.nodes.includes(node))
        return; worldDimensions(resolution.value, grid.value); if (!regionCount.reportValidity())
        return; if (Object.keys(resizeWorldLayout(layout, Number(grid.value))).length < Object.keys(layout).length && !await libraryConfirm('Shrink world grid', 'Shrinking removes painted tiles outside the new grid. Continue?', 'Continue'))
        return; if (!overlay.isConnected || visibleGraph() !== graph || !graph.nodes.includes(node)) return; const nextLayout = resizeWorldLayout(layout, Number(grid.value)); const missing = disconnectedWorldTiles(graph, node, nextLayout); for (const key of missing)
        delete nextLayout[key]; if (commitGroupEdit(() => Object.assign(node.parameters, { worldResolution: resolution.value, worldGrid: grid.value, worldBlend: Number(blend.value), worldLayout: JSON.stringify(nextLayout), worldStudioSettings: settingsSnapshot() })) === false)
        return; render(); if (editorState.selected === node.id)
        showProperties(node.id); evaluate(); layout = readWorldLayout(node.parameters.worldLayout); undo = []; update(); close(); };
    randomPanel.className = 'world-section';
    left.append(make('strong', '', 'Terrain Sources'), library);
    const generationTools = make('div', 'world-generation-tools');
    generationTools.append(randomButton);
    toolbar.append(tabs, tools);
    center.append(toolbar, canvas, preview);
    randomPanel.append(generationTools, randomStatus);
    randomSeed.title = 'Seed for the next random world';
    regionCount.title = 'Number of terrain regions';
    // Keep errors visible without reserving space for routine hints.
    randomStatus.setAttribute('role', 'alert');
    previewStatus.setAttribute('role', 'alert');
    center.append(previewStatus);
    randomStatus.hidden = previewStatus.hidden = true;
    const settings = make('div', 'world-section');
    settings.append(make('strong', '', 'World Settings'), field('Heightmap resolution (px)', resolution), field('Tile resolution (px)', tileSize), blendRange.wrap);
    const params = make('details', 'world-section world-variation');
    const summary = make('summary', '', 'Parameter Variation');
    summary.title = 'Optional per-tile parameter overrides; seeds vary automatically';
    params.append(summary, variation);
    right.append(settings, randomPanel, params);
    const footer = make('footer', 'world-studio-footer');
    apply.classList.add("hannes-action-primary");
    footer.append(closeButton, apply);
    addWindowClose(header, closeButton);
    workspace.append(left, center, right);
    body.append(workspace);
    dialog.append(header, body, footer);
    overlay.append(dialog);
    document.body.append(overlay);
    releaseWindow = registerWindow(overlay, dismissWindow, {launcher, dirty});
    load(initialNode.id);
    closeButton.focus();
}
