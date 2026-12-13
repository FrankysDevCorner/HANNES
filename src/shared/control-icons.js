// Local, dependency-free 24-unit outline icons for symbol-only controls.
const icons = {
    close: ['M6 6l12 12M18 6L6 18', 'Close'],
    undo: ['M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12', 'Undo'],
    redo: ['M15 5l5 5-5 5M20 10H10a6 6 0 0 0 0 12', 'Redo'],
    reset: ['M3 11a9 9 0 1 1 3 8M3 4v7h7', 'Reset'],
    refresh: ['M20 11a8 8 0 1 0-2 7M20 4v7h-7', 'Refresh'],
    plus: ['M12 5v14M5 12h14', 'Increase'], minus: ['M5 12h14', 'Decrease'],
    up: ['M12 19V5M5 12l7-7 7 7', 'Go up'],
    down: ['M12 5v14M5 12l7 7 7-7', 'Move down'],
    swap: ['M3 7h17l-4-4M21 17H4l4 4', 'Invert'],
    settings: ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM10 3h4l1 3 3 1 3 3-2 3 1 3-3 3-3-1-2 3-4-1-1-3-3-1-1-4 3-2V7l3-1z', 'Settings'],
    help: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17h.01', 'Help'],
    book: ['M12 6C8 3 5 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-2-1-5-2-9 1v14', 'Academy'],
    home: ['M3 11l9-8 9 8M5 10v11h5v-7h4v7h5V10', 'Main Graph'],
    check: ['M5 12l4 4L19 6', 'Selected'], expose: ['M6 18L18 6M8 6h10v10', 'Expose'],
    star: ['M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z', 'Favorite'],
};
const glyphs = new Map(Object.entries({ '×': 'close', '✕': 'close', '↶': 'undo', '↷': 'redo', '↺': 'reset', '↻': 'refresh', '+': 'plus', '−': 'minus', '↑': 'up', '↓': 'down', '⇄': 'swap', '⚙': 'settings', '?': 'help', '▤': 'book', '⌂': 'home', '✓': 'check', '↗': 'expose', '★': 'star', '☆': 'star' }));
export function convertControlIcon(button) {
    // Only plain symbol controls; leave existing SVGs and mixed/text labels alone.
    if (button.children.length || button.classList.contains('hannes-character'))
        return false;
    const glyph = button.textContent.trim(), name = glyphs.get(glyph);
    if (!name)
        return false;
    // User-provided node/group names may themselves be a single symbol.
    if (button.closest('.node-palette-item') && !button.classList.contains('node-favorite-toggle'))
        return false;
    if (button.closest('#group-breadcrumb') && glyph !== '⌂')
        return false;
    const [d, label] = icons[name], ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', width: '16', height: '16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.75', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false', class: 'hannes-control-icon' }))
        svg.setAttribute(key, value);
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    if (glyph === '★')
        path.setAttribute('fill', 'currentColor');
    svg.append(path);
    if (!button.hasAttribute('aria-label') && !button.hasAttribute('aria-labelledby'))
        button.setAttribute('aria-label', button.title || label);
    button.replaceChildren(svg);
    return true;
}
