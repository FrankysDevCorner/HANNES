import { renderBenchmark } from './benchmark-panel.js';
const $ = id => document.getElementById(id);
let data = {}, tab = 'overview', paused = false, sort = 'durationMs', last = 0;
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null)
    n.textContent = text; if (cls)
    n.className = cls; return n; };
const fmt = (v, suffix = '') => v == null || !Number.isFinite(v) ? '—' : `${Number(v.toFixed(2))}${suffix}`;
function metrics(items) { const grid = el('div', null, 'metrics'); for (const [label, value] of items) {
    const card = el('div', null, 'metric');
    card.append(el('small', label), el('strong', value));
    grid.append(card);
} return grid; }
function panel(title) { const p = el('section', null, 'panel'); p.append(el('h2', title)); return p; }
function table(headers, rows) { const wrap = el('div', null, 'scroll'), t = el('table'), h = el('tr'); for (const label of headers)
    h.append(el('th', label)); t.append(h); for (const row of rows) {
    const tr = el('tr');
    for (const v of row)
        tr.append(el('td', v));
    t.append(tr);
} wrap.append(t); return wrap; }
function chart(history) { const p = panel('Dispatch to result · last 120 refreshes'); const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 600 180'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Evaluation duration history'); const max = Math.max(1, ...history.map(h => h.ms)); for (let i = 0; i < 5; i++) {
    const y = 10 + i * 38, l = document.createElementNS(ns, 'line');
    for (const [k, v] of Object.entries({ x1: 55, x2: 595, y1: y, y2: y, stroke: '#34414d' }))
        l.setAttribute(k, v);
    svg.append(l);
    const t = document.createElementNS(ns, 'text');
    t.setAttribute('x', 0);
    t.setAttribute('y', y + 4);
    t.setAttribute('fill', '#9baab9');
    t.setAttribute('font-size', 10);
    t.textContent = fmt(max * (1 - i / 4), ' ms');
    svg.append(t);
} const line = document.createElementNS(ns, 'polyline'); line.setAttribute('points', history.map((h, i) => `${55 + i * 540 / Math.max(1, history.length - 1)},${162 - h.ms / max * 152}`).join(' ')); line.setAttribute('fill', 'none'); line.setAttribute('stroke', '#8dc7a3'); line.setAttribute('stroke-width', '2'); svg.append(line); if (history.length === 1) {
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', 55);
    dot.setAttribute('cy', 162 - history[0].ms / max * 152);
    dot.setAttribute('r', 4);
    dot.setAttribute('fill', '#8dc7a3');
    svg.append(dot);
} p.append(svg, el('small', history.length ? `${history.length} refreshes · oldest → newest (event order, not clock time)` : 'Waiting for evaluation')); return p; }
function render() { if (tab === 'benchmark') {
    renderBenchmark($('content'));
    return;
} const root = $('content'), l = data.latest ?? {}, i = l.insights, rows = l.rows ?? [], d = l.diagnostics ?? {}, v = data.viewer ?? {}, hits = rows.filter(r => r.cached).length, ratio = rows.length ? hits / rows.length * 100 : null; root.replaceChildren(); if (tab === 'overview') {
    root.append(metrics([['Dispatch to result', fmt(i?.elapsedMs, ' ms')], ['Profile cache hit rate', fmt(ratio, '%')], ['Observed viewer FPS', fmt(v.fps)], ['Dispatched jobs', fmt(i?.dispatched)]]), chart(data.history ?? []));
    const p = panel('Latest refresh · profiled visits');
    p.append(metrics([['Cache HIT', rows.length ? hits : '—'], ['Non-HIT', rows.length ? rows.length - hits : '—']]));
    const bar = el('div', null, 'bar'), fill = el('i');
    fill.style.width = `${ratio ?? 0}%`;
    bar.append(fill);
    p.append(bar, el('small', 'Non-HIT visits are not necessarily fresh calculations. Missing profiles are not zero work.'));
    root.append(p);
}
else if (tab === 'nodes') {
    const p = panel('Node visits · latest completed refresh');
    const b = el('button', sort === 'durationMs' ? 'Sort: duration ↓' : 'Sort: name A–Z');
    b.onclick = () => { sort = sort === 'durationMs' ? 'name' : 'durationMs'; render(); };
    p.append(b, table(['Node', 'Phase', 'Operation', 'Time', 'Cache'], [...rows].sort((a, b) => sort === 'durationMs' ? b.durationMs - a.durationMs : a.name.localeCompare(b.name)).map(r => [r.name, r.phase, r.type, fmt(r.durationMs, ' ms'), r.cached ? 'HIT' : 'Non-HIT'])));
    root.append(p);
}
else if (tab === 'cache') {
    root.append(metrics([['Hits (cache counters)', fmt(d.hits)], ['Misses (cache counters)', fmt(d.misses)], ['Payload', fmt(d.payloadBytes == null ? null : d.payloadBytes / 1048576, ' MiB')], ['Entries', d.entries == null ? '—' : `${d.entries} / ${d.maxEntries}`], ['Evictions', fmt(d.evictions)], ['Evaluation budget', fmt(d.maxBytes == null ? null : d.maxBytes / 1048576, ' MiB')], ['Oversized skips', fmt(d.oversizedSkips)], ['Raw World tiles', fmt(d.worldTiles?.bytes == null ? null : d.worldTiles.bytes / 1048576, ' MiB')], ['World tile budget', fmt(d.worldTiles?.maxBytes == null ? null : d.worldTiles.maxBytes / 1048576, ' MiB')], ['World tile entries', fmt(d.worldTiles?.entries)]]), el('p', 'Latest available batch cache diagnostics; payload excludes overhead and is not total RAM.', 'muted'));
}
else {
    const p = panel('Latest completed jobs · ' + (l.source ?? 'unknown'));
    p.append(table(['Job', 'Status', 'Visits', 'HIT', 'Profile time'], (i?.rows ?? []).map(r => [r.key, r.status, fmt(r.visits), fmt(r.hits), fmt(r.ms, ' ms')])));
    root.append(p, metrics([['Draw calls', fmt(v.calls)], ['Textures', fmt(v.textures)], ['Geometries', fmt(v.geometries)], ['Decoded image pixels', fmt(v.decodedBytes == null ? null : v.decodedBytes / 1048576, ' MiB')]]), el('small', 'Worker queue and instantaneous utilization are not instrumented. Viewer samples depend on editor rendering.'));
} }
$('tabs').addEventListener('click', e => { if (!e.target.dataset.tab)
    return; tab = e.target.dataset.tab; for (const b of document.querySelectorAll('[data-tab]'))
    b.setAttribute('aria-pressed', String(b.dataset.tab === tab)); render(); });
$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? 'Resume' : 'Pause'; $('pause').setAttribute('aria-pressed', String(paused)); };
window.addEventListener('message', e => { if (e.source !== window.opener || e.origin !== location.origin || e.data?.type !== 'hannes-monitor-data' || paused)
    return; data = e.data; last = Date.now(); if (tab !== 'benchmark')
    render(); });
function tick() { if (!window.opener || window.opener.closed) {
    $('connection').textContent = 'Editor disconnected';
    return;
} $('connection').textContent = paused ? 'Paused' : Date.now() - last < 3500 ? '● Connected' : 'Waiting for editor'; if (!paused)
    window.opener.postMessage('hannes-monitor-request', location.origin); }
render();
tick();
setInterval(tick, 1000);
