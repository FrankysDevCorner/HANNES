import { segments } from '../../../engine/nodes/masks/spline/implementation.js';
import { editorState } from '../../app/state.js';
import { visibleGraph } from "../../groups/group-navigation.js";
import { expandGroups } from "../../../engine/groups/groups.js";
import { evaluate, runGraph } from '../../evaluation/evaluate.js';
import { commitGroupEdit } from '../../groups/boundary.js';
import { captureHistory, commitHistory } from '../../project/history-controller.js';
export const splineSelection = new WeakMap();
export function renderSplineEditor(node, pane) {
    let curves = structuredClone(node.parameters.curves ?? []), active = 0, selected = -1, drag = null;
    const previous = splineSelection.get(node);
    if (previous && curves[previous.active]) {
        active = previous.active;
        selected = curves[active].points[previous.selected] ? previous.selected : -1;
    }
    const controls = document.createElement('div'), canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    canvas.className = 'property-editor-surface property-editor-square';
    controls.className = 'property-editor-actions';
    const picker = document.createElement('select');
    picker.setAttribute('aria-label', 'Active curve');
    controls.append(picker);
    pane.append(controls, canvas);
    const ctx = canvas.getContext('2d');
    const mode = document.createElement('select');
    for (const name of ['outline', 'fill', 'soft-fill']) {
        const o = document.createElement('option');
        o.value = name;
        o.textContent = { 'outline': 'Outline', 'fill': 'Fill', 'soft-fill': 'Soft Fill' }[name];
        mode.append(o);
    }
    mode.title = 'Closed curve mode';
    mode.setAttribute('aria-label', 'Closed curve mode');
    controls.append(mode);
    const scale = document.createElement('input');
    scale.type = 'number';
    scale.min = '.1';
    scale.max = '4';
    scale.step = 'any';
    scale.title = 'Selected point width multiplier';
    const label = document.createElement('label');
    label.className = 'property';
    label.textContent = 'Point width × ';
    label.append(scale);
    pane.append(label);
    const background = document.createElement('canvas');
    background.width = background.height = 320;
    let hasBackground = false;
    const note = document.createElement('small');
    pane.append(note);
    button('Refresh terrain', () => { loadBackground(); paint(); });
    function loadBackground() { hasBackground = false; try {
        const graph = expandGroups(visibleGraph(), editorState.groups);
        const wire = graph.connections.find(c => c.to.node === node.id && c.to.input === 'heightmap');
        if (!wire) {
            note.textContent = 'No reference terrain connected';
            return;
        }
        const map = runGraph(graph, { outputNodeId: wire.from.node, outputPort: wire.from.output }).result;
        if (!map?.data || !map.width || !map.height)
            throw Error('No raster');
        const bc = background.getContext('2d'), image = bc.createImageData(320, 320);
        for (let y = 0; y < 320; y++)
            for (let x = 0; x < 320; x++) {
                const v = Math.round(255 * Math.max(0, Math.min(1, map.data[Math.round(y / 319 * (map.height - 1)) * map.width + Math.round(x / 319 * (map.width - 1))])));
                const i = (y * 320 + x) * 4;
                image.data.set([v, v, v, 255], i);
            }
        bc.putImageData(image, 0, 0);
        hasBackground = true;
        note.textContent = 'Reference terrain';
    }
    catch (e) {
        note.textContent = 'Reference unavailable: ' + e.message;
    } }
    function sync() { const c = curves[active]; mode.disabled = !c?.closed; mode.value = c?.mode ?? 'outline'; scale.disabled = !c?.points[selected]; scale.value = c?.points[selected]?.widthScale ?? 1; }
    mode.onchange = () => { if (curves[active]?.closed) {
        curves[active].mode = mode.value;
        save();
    } };
    scale.onchange = () => { const p = curves[active]?.points[selected]; if (p && scale.validity.valid && scale.value !== '') {
        p.widthScale = Number(scale.value);
        save();
    }
    else
        sync(); };
    function paint() { splineSelection.set(node,{active, selected}); sync(); ctx.fillStyle = '#17212b'; ctx.fillRect(0, 0, 320, 320); if (hasBackground) {
        ctx.globalAlpha = .65;
        ctx.drawImage(background, 0, 0);
        ctx.globalAlpha = 1;
    } ctx.strokeStyle = '#293e4c'; ctx.lineWidth = 1; for (let i = 0; i <= 320; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 320);
        ctx.moveTo(0, i);
        ctx.lineTo(320, i);
        ctx.stroke();
    } for (let i = 0; i < curves.length; i++) {
        const lines = segments([curves[i]], node.parameters.interpolation);
        if (curves[i].closed && curves[i].mode && curves[i].mode !== 'outline' && lines.length) {
            ctx.fillStyle = '#8dc7a344';
            ctx.beginPath();
            ctx.moveTo(lines[0][0].x * 320, lines[0][0].y * 320);
            for (const [, b] of lines)
                ctx.lineTo(b.x * 320, b.y * 320);
            ctx.closePath();
            ctx.fill('evenodd');
        }
        for (const [a, b] of lines) {
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#8dc7a333';
            ctx.lineWidth = (node.parameters.width ?? .12) * 320 * ((a.widthScale ?? 1) + (b.widthScale ?? 1)) / 2;
            ctx.beginPath();
            ctx.moveTo(a.x * 320, a.y * 320);
            ctx.lineTo(b.x * 320, b.y * 320);
            if (!curves[i].closed || curves[i].mode !== 'fill')
                ctx.stroke();
            ctx.strokeStyle = i === active ? '#8dc7a3' : '#72838d';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
        for (const [j, p] of curves[i].points.entries()) {
            ctx.fillStyle = i === active && j === selected ? '#fff' : '#8dc7a3';
            ctx.beginPath();
            ctx.arc(p.x * 320, p.y * 320, 4, 0, Math.PI * 2);
            ctx.fill();
        }
    } }
    function refresh() { picker.replaceChildren();
        picker.disabled = curves.length === 0;
        if (picker.disabled) picker.add(new Option('No curves','0'));
        curves.forEach((_, i) => { const o = document.createElement('option'); o.value = i; o.textContent = `Curve ${i + 1}`; picker.append(o); }); picker.value = active; paint(); }
    function save() { const before = captureHistory(); const change = () => { node.parameters.curves = structuredClone(curves); }; if (editorState.activeGroupId) {
        if (commitGroupEdit(change) === false) {
            curves = structuredClone(node.parameters.curves ?? []);
            refresh();
            return;
        }
    }
    else {
        change();
        commitHistory(before);
    } refresh(); evaluate(); }
    picker.onchange = () => { active = Number(picker.value); selected = -1; paint(); };
    function button(label, fn) { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; controls.append(b); }
    button('Add curve', () => { if (curves.length >= 32)
        return; curves.push({ points: [], closed: false }); active = curves.length - 1; selected = -1; save(); });
    button('Toggle closed curve', () => { if (curves[active]) {
        curves[active].closed = !curves[active].closed;
        save();
    } });
    button('Delete point', () => { if (selected >= 0 && curves[active]) {
        curves[active].points.splice(selected, 1);
        selected = -1;
        save();
    } });
    button('Delete curve', () => { if (curves[active]) {
        curves.splice(active, 1);
        active = Math.max(0, active - 1);
        selected = -1;
        save();
    } });
    function point(e) { const r = canvas.getBoundingClientRect(); return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) }; }
    canvas.onpointerdown = e => { if (e.button !== 0 || drag !== null)
        return; const p = point(e); if (!curves.length)
        curves.push({ points: [], closed: false }); const pts = curves[active].points; selected = pts.findIndex(q => Math.hypot(q.x - p.x, q.y - p.y) < .035); if (selected < 0) {
        if (pts.length >= 64)
            return;
        selected = pts.push(p) - 1;
    } drag = e.pointerId; canvas.setPointerCapture(drag); paint(); };
    canvas.onpointermove = e => { if (drag !== e.pointerId)
        return; Object.assign(curves[active].points[selected], point(e)); paint(); };
    canvas.onpointerup = e => { if (drag !== e.pointerId)
        return; drag = null; save(); };
    canvas.onpointercancel = () => { drag = null; curves = structuredClone(node.parameters.curves ?? []); active = Math.min(active, Math.max(0, curves.length - 1)); selected = -1; refresh(); };
    loadBackground();
    refresh();
    return paint;
}
