// Isolated teaching models: no editor state or graph mutations.
const N = 96;
const clamp = x => Math.max(0, Math.min(1, x));
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7 + 19) * 43758.5453; return v - Math.floor(v); };
function noise(x, y, gradient = false) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; const corner = (a, b) => { const h = hash(i + a, j + b); return gradient ? Math.cos(h * 6.2831853) * (u - a) + Math.sin(h * 6.2831853) * (v - b) : h; }; const z = mix(mix(corner(0, 0), corner(1, 0), fade(u)), mix(corner(0, 1), corner(1, 1), fade(u)), fade(v)); return gradient ? clamp(.5 + z * .65) : z; }
const configs = {
    'understanding-heightmaps': { node: 'Height field', param: 'Peak height', min: 0, max: 1, step: .05, value: .8, tip: 'Change the peak height. Brighter pixels represent higher ground; the profile shows the middle row.' },
    'understanding-perlin-noise': { node: 'Gradient noise', param: 'Frequency', min: 1, max: 12, step: 1, value: 4, tip: 'Increase frequency to fit more gradient cells into the same area. This is a simplified Perlin-style gradient model, not the editor’s Value Noise.' },
    'understanding-fractal-noise': { node: 'Layered value noise', param: 'Octaves', min: 1, max: 6, step: 1, value: 3, tip: 'Add layers at twice the frequency and half the amplitude. Fine details accumulate over the broad shapes.' },
    'understanding-voronoi': { node: 'Nearest seed', param: 'Seed count', min: 2, max: 30, step: 1, value: 8, tip: 'Add seeds and observe how each pixel belongs to its nearest seed. Bright dots mark the seeds.' },
    'understanding-erosion': { node: 'Thermal relaxation', param: 'Iterations', min: 0, max: 30, step: 1, value: 8, tip: 'Compare the original and relaxed terrain. This simplified thermal model moves material downhill above a slope threshold; it is not hydraulic erosion.' }
};
export function calculate(id, value) {
    const data = new Float32Array(N * N);
    const seeds = Array.from({ length: id.endsWith('voronoi') ? value : 0 }, (_, i) => [hash(i, 8), hash(i, 9)]);
    for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
            const u = x / (N - 1), v = y / (N - 1);
            let z = 0;
            if (id.endsWith('heightmaps'))
                z = value * Math.exp(-12 * ((u - .5) ** 2 + (v - .5) ** 2));
            else if (id.endsWith('perlin-noise'))
                z = noise(u * value, v * value, true);
            else if (id.endsWith('fractal-noise')) {
                let a = 1, total = 0;
                for (let k = 0; k < value; k++) {
                    z += a * noise(u * 3 * 2 ** k, v * 3 * 2 ** k);
                    total += a;
                    a *= .5;
                }
                z /= total;
            }
            else if (id.endsWith('voronoi')) {
                let d = Infinity, index = 0;
                seeds.forEach(([sx, sy], i) => { const t = (u - sx) ** 2 + (v - sy) ** 2; if (t < d) {
                    d = t;
                    index = i;
                } });
                z = .18 + .72 * hash(index, 21);
                if (d < .00012)
                    z = 1;
            }
            else
                z = clamp(.55 * noise(u * 5, v * 5) + .45 * noise(u * 19, v * 19));
            data[y * N + x] = z;
        }
    if (id.endsWith('erosion'))
        for (let k = 0; k < value; k++) {
            const delta = new Float32Array(data.length);
            for (let y = 0; y < N; y++)
                for (let x = 0; x < N; x++) {
                    const i = y * N + x;
                    for (const j of [x + 1 < N ? i + 1 : -1, y + 1 < N ? i + N : -1]) {
                        if (j < 0)
                            continue;
                        const d = data[i] - data[j];
                        const flow = Math.sign(d) * Math.max(0, Math.abs(d) - .035) * .12;
                        delta[i] -= flow;
                        delta[j] += flow;
                    }
                }
            for (let i = 0; i < data.length; i++)
                data[i] += delta[i];
        }
    return data;
}
export function mountExperiment(article, id) { if (id === 'understanding-vectors')
    return mountVectors(article); const c = configs[id]; if (!c)
    return; const section = document.createElement('section'); section.className = 'academy-experiment'; section.innerHTML = `<h3>Interactive experiment</h3><p>${c.tip}</p><div class="academy-mini-graph"><div><strong>${c.node}</strong><label>${c.param} <output></output><input type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${c.value}"></label></div><span aria-hidden="true">→</span><div><strong>Preview</strong><canvas width="96" height="96" role="img" aria-label="Calculated experiment preview"></canvas></div></div><canvas class="academy-profile" width="288" height="64" role="img" aria-label="Middle row height or value profile"></canvas><p class="academy-muted">Middle row profile · isolated teaching model · your project is unchanged.</p><button type="button" data-experiment-reset>Reset experiment</button>`; const anchor = article.querySelector('.academy-visual') || article.querySelector('.academy-field-note') || article.querySelector('.academy-goal'); anchor.after(section); const input = section.querySelector('input'), out = section.querySelector('output'), canvas = section.querySelector('canvas'), profile = section.querySelector('.academy-profile'); function draw() { const value = Number(input.value); out.textContent = String(value); const data = calculate(id, value), ctx = canvas.getContext('2d'), p = profile.getContext('2d'); if (!ctx || !p)
    return; const img = ctx.createImageData(N, N); data.forEach((v, i) => { const g = Math.round(clamp(v) * 255); img.data.set([g, g, g, 255], i * 4); }); ctx.putImageData(img, 0, 0); p.clearRect(0, 0, 288, 64); p.strokeStyle = '#a8d7ef'; p.lineWidth = 2; p.beginPath(); for (let x = 0; x < N; x++) {
    const a = x * 287 / (N - 1), b = 62 - clamp(data[48 * N + x]) * 60;
    if (x)
        p.lineTo(a, b);
    else
        p.moveTo(a, b);
} p.stroke(); } input.addEventListener('input', draw); section.querySelector('[data-experiment-reset]').addEventListener('click', () => { input.value = c.value; draw(); }); draw(); }
// Isolated vector experiment using raster coordinates, like Directional Field.
function mountVectors(article) {
    const section = document.createElement('section');
    section.className = 'academy-experiment';
    section.innerHTML = `<h3>Interactive experiment</h3><p>Rotate the arrow and change its strength. Watch the signed components and length. Positive Y points down.</p><div class="academy-mini-graph"><div><strong>Directional Field</strong><label>Angle <output></output><input type="range" min="0" max="360" step="5" value="45"></label><label>Strength <output></output><input type="range" min="0" max="2" step="0.1" value="1"></label><p data-components aria-live="polite"></p></div><span aria-hidden="true">→</span><div><strong>Vector preview</strong><canvas width="192" height="192" role="img" aria-label="Vector arrow and coordinate axes"></canvas></div></div><p class="academy-muted">Isolated teaching model · your project is unchanged.</p><button type="button">Reset experiment</button>`;
    (article.querySelector('.academy-field-note') || article.querySelector('.academy-goal')).after(section);
    const [angle, strength] = section.querySelectorAll('input'), [ao, so] = section.querySelectorAll('output'), ctx = section.querySelector('canvas').getContext('2d');
    function draw() { const a = Number(angle.value), m = Number(strength.value), r = a * Math.PI / 180, x = Math.cos(r) * m, y = Math.sin(r) * m; ao.textContent = a + '°'; so.textContent = m.toFixed(1); const fmt = v => (Math.abs(v) < .005 ? 0 : v).toFixed(2); section.querySelector('[data-components]').textContent = `X: ${fmt(x)} · Y: ${fmt(y)} · Length: ${fmt(Math.hypot(x, y))}`; if (!ctx)
        return; ctx.clearRect(0, 0, 192, 192); ctx.strokeStyle = '#718597'; ctx.fillStyle = '#d5e4ef'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(8, 96); ctx.lineTo(184, 96); ctx.moveTo(96, 8); ctx.lineTo(96, 184); ctx.stroke(); ctx.fillText('+X', 174, 89); ctx.fillText('+Y', 102, 181); const ex = 96 + x * 37, ey = 96 + y * 37; ctx.strokeStyle = '#83b9a2'; ctx.fillStyle = '#83b9a2'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(96, 96); ctx.lineTo(ex, ey); ctx.stroke(); ctx.beginPath(); if (m === 0) {
        ctx.arc(96, 96, 4, 0, Math.PI * 2);
    }
    else {
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 10 * Math.cos(r - .5), ey - 10 * Math.sin(r - .5));
        ctx.lineTo(ex - 10 * Math.cos(r + .5), ey - 10 * Math.sin(r + .5));
        ctx.closePath();
    } ctx.fill(); }
    angle.addEventListener('input', draw);
    strength.addEventListener('input', draw);
    section.querySelector('button').addEventListener('click', () => { angle.value = 45; strength.value = 1; draw(); });
    draw();
}
