import { readSetting } from "../../../shared/storage-migration.js";
const KEY = 'hannes-benchmark-history-v1';
const names = { noise: 'Noise generation', complex: 'Complex graph', groups: 'Nested groups', world: 'World composition', cache: 'Cache efficiency', previews: 'Preview engine jobs', memory: 'Memory stress' };
let history = [];
try {
    const value = JSON.parse(readSetting(localStorage, KEY) || '[]');
    if (Array.isArray(value))
        history = value.slice(0, 30);
}
catch { }
let worker = null, status = 'Ready', kind = 'noise', resolution = 512, runs = 5;
const el = (tag, text) => { const n = document.createElement(tag); if (text != null)
    n.textContent = text; return n; };
export function renderBenchmark(root) {
    root.replaceChildren();
    const p = el('section');
    p.className = 'panel';
    p.append(el('h2', 'Engine benchmark · isolated worker'), el('p', 'Fixed synthetic graphs, one untimed warm-up, fresh cache per cold/warm pair. No rendering, editor scheduling or transfer timing. Avoid editing during measurement.'));
    const controls = el('div');
    controls.className = 'benchmark-controls';
    function select(label, values, current, change) { const l = el('label', label + ' '), s = el('select'); for (const [v, t] of values) {
        const o = el('option', t);
        o.value = v;
        s.append(o);
    } s.value = current; s.disabled = !!worker; s.onchange = () => change(s.value); l.append(s); controls.append(l); }
    select('Scenario', Object.entries(names), kind, v => { kind = v; if (!['noise', 'cache'].includes(kind) && resolution > 1024)
        resolution = 1024; renderBenchmark(root); });
    select('Resolution', ([256, 512, 1024, 2048, 4096].filter(v => v <= 1024 || ['noise', 'cache'].includes(kind))).map(v => [v, v + ' × ' + v]), resolution, v => resolution = Number(v));
    select('Runs', [3, 5, 9].map(v => [v, v]), runs, v => runs = Number(v));
    const start = el('button', 'Run benchmark'), stop = el('button', 'Cancel');
    start.disabled = !!worker;
    stop.disabled = !worker;
    const refresh = () => { if (document.querySelector('[data-tab="benchmark"]')?.getAttribute('aria-pressed') === 'true')
        renderBenchmark(root); };
    function finish(message) { worker?.terminate(); worker = null; status = message; refresh(); }
    start.onclick = () => { try {
        worker = new Worker(new URL('./benchmark-worker.js', import.meta.url), { type: 'module' });
        status = 'Warming up';
        worker.onmessage = ({ data }) => { if (data.error)
            return finish(data.error); if (data.result) {
            history.unshift(data.result);
            history = history.slice(0, 30);
            let saved = true;
            try {
                localStorage.setItem(KEY, JSON.stringify(history));
            }
            catch {
                saved = false;
            }
            return finish(saved ? 'Completed · saved locally' : 'Completed · local storage unavailable');
        } status = `Measured ${data.done} / ${data.total} pairs`; refresh(); };
        worker.onerror = e => finish(e.message || 'Worker failed');
        worker.postMessage({ kind, resolution, runs });
        refresh();
    }
    catch (e) {
        finish(String(e));
    } };
    stop.onclick = () => finish('Cancelled');
    controls.append(start, stop);
    p.append(controls, el('p', status));
    root.append(p);
    const h = el('section');
    h.className = 'panel';
    h.append(el('h2', 'Saved results · last 30 runs'));
    const exportButton = el('button', 'Export JSON');
    exportButton.disabled = !history.length;
    exportButton.onclick = () => { const url = URL.createObjectURL(new Blob([JSON.stringify(history, null, 2)], { type: 'application/json' })); const a = el('a'); a.href = url; a.download = 'hannes-benchmarks.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    h.append(exportButton);
    const table = el('table'), head = el('tr');
    for (const s of ['Date / version', 'Scenario', 'Size / runs', 'Cold median', 'Warm median', 'Cold vs previous', 'Evictions'])
        head.append(el('th', s));
    table.append(head);
    const ms = v => Number.isFinite(v) ? v.toFixed(2) + ' ms' : '—';
    history.forEach((r, i) => { const prev = history.slice(i + 1).find(x => x.kind === r.kind && x.resolution === r.resolution && x.runs === r.runs && x.suite === r.suite && x.budget === r.budget); const tr = el('tr'); for (const v of [String(r.date) + ' / ' + r.version, names[r.kind] || r.kind, `${r.resolution} / ${r.runs}`, ms(r.coldMedian), ms(r.warmMedian), prev?.coldMedian > 0 ? ((r.coldMedian / prev.coldMedian - 1) * 100).toFixed(1) + '%' : '—', r.diagnostics?.evictions ?? '—'])
        tr.append(el('td', v)); table.append(tr); });
    const wrap = el('div');
    wrap.className = 'scroll';
    wrap.append(table);
    h.append(wrap, el('small', 'Compare on the same machine/browser under similar load. Negative delta means faster. Memory stress uses an 8 MiB cache; others use 256 MiB.'));
    root.append(h);
}
window.addEventListener('pagehide', () => { worker?.terminate(); worker = null; });
