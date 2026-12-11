export function segments(curves = [], interpolation = 'smooth') {
    if (!Array.isArray(curves) || curves.length > 32)
        throw new RangeError('Invalid spline curves');
    const result = [];
    for (const curve of curves) {
        const p = curve.points;
        if (!Array.isArray(p) || p.length > 64 || p.some(q => !q || ![q.x, q.y].every(v => Number.isFinite(v) && v >= 0 && v <= 1) || !Number.isFinite(q.widthScale ?? 1) || (q.widthScale ?? 1) < .1 || (q.widthScale ?? 1) > 4))
            throw new RangeError('Invalid spline points');
        const n = p.length;
        if (n < 2)
            continue;
        const closed = curve.closed && n > 2;
        const at = i => p[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
        for (let i = 0; i < (closed ? n : n - 1); i++) {
            const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
            let prev = b;
            const steps = interpolation === 'linear' ? 1 : 12;
            for (let j = 1; j <= steps; j++) {
                const t = j / steps;
                const coord = k => .5 * ((2 * b[k]) + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t * t * t);
                const next = { ...(steps === 1 ? c : { x: coord('x'), y: coord('y') }), widthScale: (b.widthScale ?? 1) * (1 - t) + (c.widthScale ?? 1) * t };
                result.push([prev, next]);
                prev = next;
            }
        }
    }
    return result;
}
export function execute(inputs = {}, params = {}) {
    const base = inputs.heightmap;
    const width = base?.width ?? params.resolution ?? 256, height = base?.height ?? width;
    if (![width, height].every(v => Number.isInteger(v) && v >= 2 && v <= 4096))
        throw new RangeError('Invalid spline resolution');
    const radius = (params.width ?? .12) / 2, falloff = params.falloff ?? 1;
    if (!Number.isFinite(radius) || radius <= 0 || radius > .5 || !Number.isFinite(falloff) || falloff < 0 || falloff > 1)
        throw new RangeError('Invalid spline profile');
    const lines = segments(params.curves, params.interpolation);
    const variable = lines.some(([a, b]) => (a.widthScale ?? 1) !== 1 || (b.widthScale ?? 1) !== 1);
    const fills = (params.curves ?? []).filter(c => c.closed && c.points.length > 2 && ["fill", "soft-fill"].includes(c.mode)).map(c => ({ mode: c.mode, lines: segments([c], params.interpolation) }));
    const mask = new Float32Array(width * height), distance = new Float32Array(width * height).fill(1);
    const outlineLines = fills.length ? segments((params.curves ?? []).filter(c => !(c.closed && c.points.length > 2 && ["fill", "soft-fill"].includes(c.mode))), params.interpolation) : lines;
    // Spatial bins avoid scanning every segment for every pixel. Distance is normalized by the unit-square diagonal.
    const size = 32, bins = Array.from({ length: size * size }, () => []);
    for (const [a, b] of lines) {
        const dx = b.x - a.x, dy = b.y - a.y;
        const line = { a, dx, dy, len: dx * dx + dy * dy };
        const clamp = v => Math.max(0, Math.min(size - 1, Math.floor(v * size)));
        for (let y = clamp(Math.min(a.y, b.y)); y <= clamp(Math.max(a.y, b.y)); y++)
            for (let x = clamp(Math.min(a.x, b.x)); x <= clamp(Math.max(a.x, b.x)); x++)
                bins[y * size + x].push(line);
    }
    // Conservative expanded bounds: outside these boxes the profile is exactly zero.
    const outlineBounds = outlineLines.map(([a, b]) => ({ a, b, pad: radius * Math.max(a.widthScale ?? 1, b.widthScale ?? 1) }));
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            if (!lines.length)
                continue;
            const u = x / (width - 1), v = y / (height - 1), bx = Math.min(size - 1, Math.floor(u * size)), by = Math.min(size - 1, Math.floor(v * size));
            let best = 2;
            for (let r = 0; r < size; r++) {
                for (let yy = Math.max(0, by - r); yy <= Math.min(size - 1, by + r); yy++)
                    for (let xx = Math.max(0, bx - r); xx <= Math.min(size - 1, bx + r); xx++) {
                        if (Math.max(Math.abs(xx - bx), Math.abs(yy - by)) !== r)
                            continue;
                        for (const l of bins[yy * size + xx]) {
                            const t = l.len ? Math.max(0, Math.min(1, ((u - l.a.x) * l.dx + (v - l.a.y) * l.dy) / l.len)) : 0;
                            const dx = u - l.a.x - t * l.dx, dy = v - l.a.y - t * l.dy;
                            best = Math.min(best, dx * dx + dy * dy);
                        }
                    }
                if (best <= (r / size) ** 2)
                    break;
            }
            const d = Math.sqrt(best), i = y * width + x;
            distance[i] = Math.min(1, d / Math.SQRT2);
            let t = d > radius ? 0 : falloff === 0 ? 1 : Math.min(1, (radius - d) / (radius * falloff));
            t = Math.max(0, t);
            mask[i] = params.profile === 'linear' ? t : params.profile === 'sharp' ? t ** 3 : params.profile === 'flat' ? Math.min(1, t * 3) : t * t * (3 - 2 * t);
            if (variable || fills.length) {
                let strongest = 0;
                for (const { a, b, pad } of outlineBounds) {
                    if (u < Math.min(a.x, b.x) - pad || u > Math.max(a.x, b.x) + pad || v < Math.min(a.y, b.y) - pad || v > Math.max(a.y, b.y) + pad)
                        continue;
                    const { distance: dist, scale } = segmentSample(a, b, u, v);
                    strongest = Math.max(strongest, profileValue(dist, radius * scale, falloff, params.profile));
                }
                mask[i] = strongest;
            }
            for (const fill of fills) {
                let inside = false, nearest = Infinity, scale = 1;
                for (const [a, b] of fill.lines) {
                    if ((a.y > v) !== (b.y > v) && u < (b.x - a.x) * (v - a.y) / (b.y - a.y) + a.x)
                        inside = !inside;
                    if (u < Math.min(a.x, b.x) - nearest || u > Math.max(a.x, b.x) + nearest || v < Math.min(a.y, b.y) - nearest || v > Math.max(a.y, b.y) + nearest)
                        continue;
                    const sample = segmentSample(a, b, u, v);
                    if (sample.distance < nearest) {
                        nearest = sample.distance;
                        scale = sample.scale;
                    }
                }
                if (inside || nearest < 1e-12)
                    mask[i] = Math.max(mask[i], 1);
                else if (fill.mode === 'soft-fill')
                    mask[i] = Math.max(mask[i], profileValue(nearest, radius * scale, falloff, params.profile));
            }
        }
    return { heightmap: { width, height, data: mask }, distance: { width, height, data: distance } };
}
function segmentSample(a, b, x, y) { const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy; const t = len ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len)) : 0; return { distance: Math.hypot(x - a.x - t * dx, y - a.y - t * dy), scale: (a.widthScale ?? 1) * (1 - t) + (b.widthScale ?? 1) * t }; }
function profileValue(d, r, falloff, profile) { const t = d > r ? 0 : falloff === 0 ? 1 : Math.max(0, Math.min(1, (r - d) / (r * falloff))); return profile === 'linear' ? t : profile === 'sharp' ? t ** 3 : profile === 'flat' ? Math.min(1, t * 3) : t * t * (3 - 2 * t); }
