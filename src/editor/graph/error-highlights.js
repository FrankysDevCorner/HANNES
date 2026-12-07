/** Session-only diagnostics from the latest completed evaluation batch. */
export function collectErrorHighlights(results, nodes, instancePath = []) {
  const ids = new Set(nodes.map(node => node.id));
  const prefix = instancePath.length ? `${instancePath.join('/')}/` : '';
  const errors = new Map();
  for (const entry of results) {
    if (!entry.error || typeof entry.nodeId !== 'string') continue;
    let id = entry.nodeId;
    if (entry.key === 'main' && prefix) {
      if (!id.startsWith(prefix)) continue;
      id = id.slice(prefix.length);
    }
    // Expanded group errors belong to the visible enclosing instance.
    if (!ids.has(id)) id = id.split('/')[0];
    if (!ids.has(id)) continue;
    if (!errors.has(id)) errors.set(id, new Set());
    errors.get(id).add(String(entry.error));
  }
  return new Map([...errors].map(([id, messages]) => [id, [...messages].join('\n')]));
}

let scope = null;
let highlights = new Map();
export function replaceErrorHighlights(graph, results, instancePath = []) {
  scope = graph;
  highlights = collectErrorHighlights(results, graph.nodes, instancePath);
}
export function applyErrorHighlight(element, graph) {
  const message = scope === graph ? highlights.get(element.dataset.id) : null;
  element.classList.toggle('evaluation-error-node', !!message);
  if (message) element.dataset.evaluationError = message;
  else delete element.dataset.evaluationError;
  const header = element.querySelector('.node-head');
  if (!header) return;
  let badge = header.querySelector('.evaluation-error-badge');
  if (message) {
    if (!badge) {
      badge = element.ownerDocument.createElement('span');
      badge.className = 'evaluation-error-badge';
      badge.textContent = '!';
      header.append(badge);
    }
    badge.title = message;
    badge.setAttribute('aria-label', message);
  } else badge?.remove();
}

// Outputs are optional consumers unless explicitly declared required.
export function missingRequiredPort(node, port, side, connections, exposed = false) {
  if (exposed || node.bypassed === true || port.optional === true) return false;
  if (side === 'output' && port.required !== true) return false;
  const endpoint = side === 'input' ? 'to' : 'from';
  return !connections.some(c => c[endpoint]?.node === node.id && c[endpoint]?.[side] === port.id);
}
