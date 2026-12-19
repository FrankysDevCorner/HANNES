import { registerWindow } from '../../editor/shared/dialogs/window-stack.js';
import { readSetting } from "../../shared/storage-migration.js";
import { authoringParameterDefault } from "../../editor/project/terrain-resolution.js";
import { clientToLayout } from "../../shared/ui-scale.js";
/** Read-only node handbook. No changes to graphs or serialization. */
import { defs, editorState } from '../../editor/app/state.js';
import { nodeAt } from '../../editor/graph/model.js';
// Editorial notes supplement registry metadata; technical ports and parameters
// always come from the live operation definition.
import { DETAILS } from './node-handbook-content.js';
import { lessons } from '../../academy/academy-content.js';
import { templatesForNode } from '../../editor/library/starter-templates.js';
const KEY = 'hannes-node-handbook-geometry-v1';
import { escapeText as esc } from '../../shared/html-escape.js';
const portTypes = {
    heightmap: 'Scalar raster: elevation, mask or image-bearing field. The meaning depends on the node.',
    'vector-field': 'Directional raster: two vector components per sample.',
    material: 'Surface data: distribution weights or a PBR map bundle. Check the node-specific requirements.',
};
function portList(ports, input = false) {
    return (ports || []).map(p => `<li><strong>${esc(p.label || p.name || p.id)}</strong> <small>${esc(p.type || '')}${input ? p.optional ? ' · optional' : ' · required' : ''}</small><div class="hannes-handbook-default">${esc(p.id)}</div></li>`).join('') || '<li>None</li>';
}
function parameterList(def, notes = {}) {
    const params = def?.params || def?.parameters || [];
    const entries = Array.isArray(params) ? params : Object.entries(params).map(([id, p]) => ({ id, ...(typeof p === 'object' && p ? p : { default: p }) }));
    return entries.map(p => {
        const metadata = [];
        if (p.default !== undefined && p.type !== 'text' && p.type !== 'points')
            metadata.push(`New node default: ${authoringParameterDefault(def.type, p)}`);
        if (p.min !== undefined && p.max !== undefined)
            metadata.push(`Range: ${p.min} – ${p.max}`);
        if (p.options?.length)
            metadata.push(`Options: ${p.options.map(o => typeof o === 'object' ? o.label ?? o.value : o).join(', ')}`);
        return `<li><strong>${esc(p.label || p.name || p.id)}</strong>${p.type ? ` <small>${esc(p.type)}</small>` : ''}${notes[p.id] || p.description ? `<p>${esc(notes[p.id] || p.description)}</p>` : ''}${metadata.length ? `<p class="hannes-handbook-default">${esc(metadata.join(' · '))}</p>` : ''}</li>`;
    }).join('') || '<li>No standard parameters. Check the node description for dedicated editors or connection-based controls.</li>';
}
function templateSection(type) {
    const matches = templatesForNode(type);
    if (!matches.length)
        return '';
    return `<h3>Practice with templates</h3><p>These built-in templates contain this node. Insert as nodes to inspect the editable wiring.</p><ul class="hannes-handbook-templates">${matches.slice(0, 4).map(e => `<li><strong>${esc(e.name)}</strong> <small>${esc(e.learningLevel)} · ${esc(e.category)}</small></li>`).join('')}</ul><button type="button" data-browse>Browse all ${matches.length} matching templates</button>`;
}
function academySection(type) {
    const matches = lessons.filter(l => l.nodes.includes(type));
    return matches.length ? `<h3>Learn in HANNES Academy</h3><div class="hannes-handbook-links">${matches.map(l => `<button type="button" data-lesson="${esc(l.id)}">${esc(l.title)}</button>`).join('')}</div>` : '';
}
function relatedSection(type) {
    const related = new Map();
    for (const entry of templatesForNode(type)) {
        for (const group of entry.groups) {
            const nodes = new Map(group.nodes.map(n => [n.id, n.type]));
            for (const c of group.connections) {
                const a = nodes.get(c.from.node), b = nodes.get(c.to.node);
                const other = a === type ? b : b === type ? a : null;
                if (other && other !== type && defs.has(other))
                    related.set(other, (related.get(other) ?? 0) + 1);
            }
            for (const binding of group.outputs ?? []) {
                if (group.id !== entry.rootGroupId || !entry.templateTerminal)
                    continue;
                const a = nodes.get(binding.from.node), b = entry.templateTerminal.type;
                if (!Object.values(entry.templateTerminal.inputs).includes(binding.id))
                    continue;
                const other = a === type ? b : b === type ? a : null;
                if (other && other !== type && defs.has(other))
                    related.set(other, (related.get(other) ?? 0) + 1);
            }
        }
    }
    const types = [...related].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([type]) => type);
    return types.length ? `<h3>Connected in example graphs</h3><div class="hannes-handbook-links">${types.map(t => `<button type="button" data-related="${esc(t)}">${esc(defs.get(t).label)}</button>`).join('')}</div>` : '';
}
export function initializeNodeHandbook() {
    if (document.getElementById('hannes-node-handbook'))
        return;
    const root = document.createElement('section');
    root.id = 'hannes-node-handbook';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Node Handbook');
    root.innerHTML = `<header class="hannes-handbook-header"><strong>Node Handbook</strong><button type="button" data-close aria-label="Close handbook">×</button></header><div class="hannes-handbook-tools"><input type="search" aria-label="Search node documentation" placeholder="Search nodes"><div class="library-toolbar-row"><div class="library-toolbar-filters"><select data-category aria-label="Filter node category"><option value="">All categories</option></select><select data-node-select aria-label="Select node"></select></div><div class="library-toolbar-actions"><label><input type="checkbox" data-follow checked> Follow selection</label></div></div><span class="hannes-handbook-status" aria-live="polite"></span></div><article class="hannes-handbook-content"></article><div class="hannes-handbook-resize" aria-hidden="true"></div>`;
    document.body.append(root);
    const search = root.querySelector('input[type=search]'), select = root.querySelector('[data-node-select]'), category = root.querySelector('[data-category]'), content = root.querySelector('article'), follow = root.querySelector('[data-follow]'), status = root.querySelector('.hannes-handbook-status');
    const getNodes = () => [...defs.values()].sort((a, b) => String(a.label || a.type).localeCompare(String(b.label || b.type)));
    for (const name of [...new Set(getNodes().map(d => d.category).filter(Boolean))].sort()) {
        const option = document.createElement('option');
        option.value = option.textContent = name;
        category.append(option);
    }
    let current = '', rendered = null, releaseWindow = null;
    const launcher = document.getElementById('node-handbook-open');
    function populate() {
        const q = search.value.trim().toLowerCase();
        const nodes = getNodes().filter(d => (!category.value || d.category === category.value) && `${d.label || ''} ${d.type} ${d.category || ''} ${d.description || ''} ${DETAILS[d.type]?.overview || ''} ${DETAILS[d.type]?.example || ''}`.toLowerCase().includes(q));
        const groups = new Map();
        for (const d of nodes) {
            const name = d.category || 'Other';
            if (!groups.has(name)) {
                const g = document.createElement('optgroup');
                g.label = name;
                groups.set(name, g);
            }
            const o = document.createElement('option');
            o.value = d.type;
            o.textContent = d.label || d.type;
            groups.get(name).append(o);
        }
        select.replaceChildren(...[...groups].sort(([a], [b]) => a.localeCompare(b)).map(([, g]) => g));
        if (!nodes.some(d => d.type === current))
            current = nodes[0]?.type ?? '';
        select.value = current;
        select.disabled = !nodes.length;
        status.textContent = `${nodes.length} / ${defs.size} nodes`;
        render();
    }
    function render() {
        const def = defs.get(current);
        if (!def) {
            content.textContent = 'No matching node documentation.';
            rendered = null;
            return;
        }
        const extra = DETAILS[current];
        const types = [...new Set([...def.inputs, ...def.outputs].map(p => p.type))];
        content.innerHTML = `<p class="hannes-handbook-category">${esc(def.category || 'Node reference')}</p><h2>${esc(def.label || def.type)}</h2><h3>Overview</h3><p>${esc(extra?.overview || def.description || 'This node processes data in the terrain graph.')}</p><h3>Inputs & outputs</h3><div class="hannes-handbook-columns"><div><h4>Inputs</h4><ul>${portList(def.inputs, true)}</ul></div><div><h4>Outputs</h4><ul>${portList(def.outputs)}</ul></div></div>${types.map(t => `<p class="hannes-handbook-port-type"><small><strong>${esc(t)}</strong> — ${esc(portTypes[t] || 'Typed graph data.')}</small></p>`).join('')}<h3>Parameters</h3><ul>${parameterList(def, extra?.parameterNotes)}</ul>${extra?.example ? `<h3>Example workflow</h3><p class="hannes-handbook-example">${esc(extra.example)}</p>` : ''}${extra?.tips ? `<h3>Practical tips</h3><p>${esc(extra.tips)}</p>` : ''}${templateSection(current)}${academySection(current)}${relatedSection(current)}${!extra ? '<p class="hannes-handbook-note">Reference entry based on the node definition. A detailed walkthrough has not been written yet.</p>' : ''}`;
        if (rendered !== current)
            content.scrollTop = 0;
        rendered = current;
    }
    document.addEventListener("hannes:terrain-resolution-changed", () => { if (!root.hidden)
        render(); });
    function selectedType() { const n = editorState.selected ? nodeAt(editorState.selected) : null; return n?.type; }
    function close(restore = true) {
        releaseWindow?.(restore);
        releaseWindow = null;
        root.hidden = true;
        launcher?.setAttribute('aria-expanded','false');
    }
    function open(type) {
        const opening = root.hidden;
        if (opening) releaseWindow = registerWindow(root, close, {blocking:false});
        root.hidden = false;
        launcher?.setAttribute('aria-expanded','true');
        const desired = type || selectedType();
        if (desired && defs.has(desired)) {
            current = desired;
            search.value = '';
            category.value = '';
        }
        if (!current)
            current = getNodes()[0]?.type || '';
        populate();
        if (opening) search.focus({preventScroll:true});
    }
    content.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button)
            return;
        if (button.hasAttribute('data-browse')) {
            close();
            document.dispatchEvent(new CustomEvent('hannes:browse-node-templates', { detail: { type: current } }));
        }
        else if (button.dataset.lesson) {
            close();
            document.dispatchEvent(new CustomEvent('hannes:open-academy', { detail: { lesson: button.dataset.lesson } }));
        }
        else if (button.dataset.related && defs.has(button.dataset.related)) {
            current = button.dataset.related;
            search.value = '';
            category.value = '';
            populate();
        }
    });
    document.addEventListener('hannes:academy-opened', () => close(false));
    document.addEventListener('hannes:open-node-handbook', e => open(e.detail?.type));
    launcher?.addEventListener('click', () => root.hidden ? open() : close());
    document.addEventListener('hannes:node-selection-changed', () => { if (!root.hidden && follow.checked) {
        const type = selectedType();
        if (type && defs.has(type))
            open(type);
    } });
    root.querySelector('[data-close]').addEventListener('click', () => close());
    search.addEventListener('input', populate);
    category.addEventListener('change', populate);
    select.addEventListener('change', () => { current = select.value; render(); });
    try {
        const saved = JSON.parse(readSetting(localStorage, KEY) || 'null');
        if (saved)
            for (const prop of ['left', 'top', 'width', 'height'])
                if (typeof saved[prop] === 'string')
                    root.style[prop] = saved[prop];
    }
    catch { }
    const save = () => { try {
        localStorage.setItem(KEY, JSON.stringify({ left: root.style.left, top: root.style.top, width: root.style.width, height: root.style.height }));
    }
    catch { } };
    root.addEventListener("hannes-window-resized", save);
    let drag = null;
    root.querySelector('header').addEventListener('pointerdown', e => { if (root.classList.contains('hannes-window-expanded') || e.target.closest('button'))
        return; drag = { x: e.clientX, y: e.clientY, left: root.offsetLeft, top: root.offsetTop }; root.querySelector('header').setPointerCapture(e.pointerId); });
    root.querySelector('header').addEventListener('pointermove', e => { if (!drag)
        return; root.setAttribute("data-manual-geometry", ""); root.style.left = `${Math.max(0, Math.min(clientToLayout(innerWidth) - root.offsetWidth, drag.left + clientToLayout(e.clientX - drag.x)))}px`; root.style.top = `${Math.max(0, Math.min(clientToLayout(innerHeight) - root.offsetHeight, drag.top + clientToLayout(e.clientY - drag.y)))}px`; });
    root.querySelector('header').addEventListener('pointerup', () => { if (drag) {
        drag = null;
        save();
    } });
    const handle = root.querySelector('.hannes-handbook-resize');
    let sizing = null;
    handle.addEventListener('pointerdown', e => { sizing = { x: e.clientX, y: e.clientY, w: root.offsetWidth, h: root.offsetHeight }; handle.setPointerCapture(e.pointerId); e.preventDefault(); });
    handle.addEventListener('pointermove', e => { if (!sizing)
        return; root.setAttribute("data-manual-geometry", ""); root.style.width = `${Math.max(340, Math.min(clientToLayout(innerWidth) - root.offsetLeft, sizing.w + clientToLayout(e.clientX - sizing.x)))}px`; root.style.height = `${Math.max(280, Math.min(clientToLayout(innerHeight) - root.offsetTop, sizing.h + clientToLayout(e.clientY - sizing.y)))}px`; });
    handle.addEventListener('pointerup', () => { if (sizing) {
        sizing = null;
        save();
    } });
}
