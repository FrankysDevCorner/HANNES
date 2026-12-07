/** Optional presentation metadata, independent of operation parameters. */
export const NODE_ICONS = Object.freeze({ mountain: '▲', diamond: '◆', layers: '▤', grid: '▦', wave: '≈', star: '★', circle: '●', bolt: 'ϟ', tree: '♠', gear: '⚙' });
export const NODE_COLORS = Object.freeze(['#42765b','#73558e','#946337','#426b94','#a34e58','#397e80','#777777']);
export function normalizeAppearance(value) {
  const result = {};
  if (typeof value?.color === 'string' && /^#[0-9a-f]{6}$/i.test(value.color)) result.color = value.color.toLowerCase();
  if (typeof value?.icon === 'string' && Object.hasOwn(NODE_ICONS, value.icon)) result.icon = value.icon;
  return result;
}
export function setNodeAppearance(node, value) {
  const appearance = normalizeAppearance(value);
  if (Object.keys(appearance).length) node.appearance = appearance;
  else delete node.appearance;
}
export function applyNodeAppearance(element, head, value) {
  const {color, icon} = normalizeAppearance(value);
  if (color) {
    element.style.setProperty('--custom-node-color', color);
    element.classList.add('custom-node-appearance');
  } else {
    element.style.removeProperty('--custom-node-color');
    element.classList.remove('custom-node-appearance');
  }
  head.querySelector('.custom-node-icon')?.remove();
  if (icon) {
    const span = head.ownerDocument.createElement('span');
    span.className = 'custom-node-icon';
    span.setAttribute('aria-hidden', 'true');
    span.textContent = NODE_ICONS[icon];
    head.prepend(span);
  }
}
