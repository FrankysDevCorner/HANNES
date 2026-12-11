/** Small, local outline icons. No font, network request or runtime dependency. */
const paths = {
    'distribute-horizontal': 'M3 3v18 M21 3v18 M6 7h3v10H6z M15 7h3v10h-3z',
    'distribute-vertical': 'M3 3h18 M3 21h18 M7 6h10v3H7z M7 15h10v3H7z',
    'align-left': 'M3 3v18 M6 5h13v5H6z M6 14h8v5H6z',
    'align-right': 'M21 3v18 M5 5h13v5H5z M10 14h8v5h-8z',
    'align-top': 'M3 3h18 M5 6h5v13H5z M14 6h5v8h-5z',
    'align-bottom': 'M3 21h18 M5 5h5v13H5z M14 10h5v8h-5z',
    back: 'M19 12H5m7-7-7 7 7 7',
    reset: 'M3 10a9 9 0 1 1 2 8 M3 4v6h6',
    snapshot: 'M3 7h4l2-3h6l2 3h4v13H3z M12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
    settings: 'M4 7h16 M4 17h16 M9 4v6 M15 14v6',
    book: 'M4 19V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0 0 4h14 M8 7h8 M8 11h6',
    bypass: 'M4 12h4l3-7 3 14 3-7h3',
    enable: 'M9 5l11 7-11 7z',
    export: 'M12 3v12m-5-5 5 5 5-5 M4 16v5h16v-5',
    import: 'M12 15V3m-5 5 5-5 5 5 M4 14v7h16v-7',
    cut: 'M6 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M8 11l13 10 M8 16L21 3',
    paste: 'M8 5H4v16h16V5h-4 M8 3h8v5H8z',
    copy: 'M8 8h12v12H8z M16 8V4H4v12h4',
    frame: 'M8 3v18 M16 3v18 M3 8h18 M3 16h18',
    group: 'M3 3h7v7H3z M14 14h7v7h-7z M14 3h7v7 M3 14v7h7',
    save: 'M4 3h13l4 4v14H3V3z M7 3v6h10V3 M7 21v-8h10v8',
    custom: 'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10 M16 3v6 M13 6h6',
    open: 'M3 5h7l2 3h9v12H3z M3 12h18',
    ungroup: 'M3 3h7v7H3z M14 14h7v7h-7z M14 3h7v7 M3 14v7h7 M10 14l4-4',
    disconnect: 'M9 15l-2 2a3 3 0 0 1-4-4l4-4a3 3 0 0 1 4 0 M15 9l2-2a3 3 0 0 1 4 4l-4 4a3 3 0 0 1-4 0 M3 3l18 18',
    trash: 'M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7',
    note: 'M4 3h16v12l-6 6H4z M14 21v-6h6 M8 8h8 M8 12h5',
    fit: 'M9 3H3v6 M15 3h6v6 M21 15v6h-6 M3 15v6h6',
    arrange: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    node: 'M5 4h14v16H5z M5 9h14 M2 13h3 M19 13h3',
};
export function decorateContextAction(element, icon) {
    const doc = element.ownerDocument;
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false', class: 'context-action-icon' }))
        svg.setAttribute(key, value);
    const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', paths[icon] || paths.node);
    svg.append(path);
    element.prepend(svg);
}
