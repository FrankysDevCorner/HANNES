import { defs, editorState, positions } from "../../editor/app/state.js";
import { defAt, createNode, connect } from "../../editor/graph/model.js";
import { beginHistoryBatch, endHistoryBatch } from "../../editor/project/history-controller.js";

export function bindSuggestions(root, message, { isVisible, showPanel }) {
  // Suggestions use the editor's normal creation and connection validation.
  let selectedPort = null;
  const suggestions = root.querySelector('.hannes-suggestions');
  document.addEventListener('terraforge:port-select', event => {
    const { node, port, side } = event.detail || {};
    if (!isVisible() || !node || !port || !['input', 'output'].includes(side)) return;
    selectedPort = { node, port, side };
  });
  function showSuggestions() {
    suggestions.replaceChildren();
    suggestions.hidden = false;
    const selected = selectedPort && defAt(selectedPort.node) ? selectedPort : null;
    const nodeId = selected?.node || editorState.selected;
    const definition = nodeId && defAt(nodeId);
    if (!definition) {
      message.textContent = 'Select a node or click a port first. Even I need a starting point.';
      suggestions.hidden = true;
      return;
    }
    const ports = selected
      ? (selected.side === 'input' ? definition.inputs : definition.outputs).filter(p => p.id === selected.port).map(p => ({ ...p, side: selected.side }))
      : [...(definition.inputs || []).map(p => ({ ...p, side: 'input' })),
         ...(definition.outputs || []).map(p => ({ ...p, side: 'output' }))];
    if (!ports.length) {
      message.textContent = 'No ports to inspect on this node.';
      return;
    }
    message.textContent = 'Choose a compatible node to add and connect it.';
    for (const port of ports) {
      const heading = document.createElement('div');
      heading.className = 'hannes-suggestion-heading';
      heading.textContent = `${port.side === 'input' ? 'IN' : 'OUT'} · ${port.label || port.name || port.id} (${port.type})`;
      suggestions.append(heading);
      const opposite = port.side === 'input' ? 'outputs' : 'inputs';
      const matches = [...defs.values()]
        .filter(def => def.type !== 'group' && (def[opposite] || []).some(p => p.type === port.type))
        .sort((a, b) => (a.label || a.type).localeCompare(b.label || b.type));
      const list = document.createElement('div');
      list.className = 'hannes-suggestion-list';
      if (!matches.length) {
        const empty = document.createElement('span');
        empty.textContent = 'No matching registered node types.';
        list.append(empty);
      }
      for (const def of matches.slice(0, 8)) {
        const matchingPorts = (def[opposite] || []).filter(p => p.type === port.type);
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'hannes-suggestion-add';
        item.textContent = `＋ ${def.label || def.name || def.type} · ${matchingPorts.map(p => p.label || p.id).join(', ')}`;
        item.title = 'Add this node and connect its compatible port';
        item.addEventListener('click', () => {
          // Keep the source captured when suggestions were shown: createNode changes selection.
          if (!defAt(nodeId)) { message.textContent = 'The source node is no longer available.'; return; }
          const targetPort = matchingPorts[0];
          const origin = positions.get(nodeId) || { x: 120, y: 120 };
          const isInput = port.side === 'input';
          const x = origin.x + (isInput ? -260 : 260);
          const y = origin.y + 32;
          let createdId;
          let connected = false;
          beginHistoryBatch();
          try {
            createdId = createNode(def.type, x, y);
            if (typeof createdId === 'string' && defAt(createdId)) {
              connected = isInput
                ? connect(createdId, targetPort.id, nodeId, port.id) === true
                : connect(nodeId, port.id, createdId, targetPort.id) === true;
            }
          } finally {
            // Even on failure, preserve any actual changes as one undo step.
            endHistoryBatch();
          }
          if (!connected) {
            message.textContent = createdId && defAt(createdId)
              ? 'Node added, but the connection failed. You can undo the addition.'
              : 'Could not add this node here.';
            return;
          }
          // Close the entire companion menu only after successful creation and connection.
          showPanel(false);
        });
        list.append(item);
      }
      if (matches.length > 8) {
        const more = document.createElement('span');
        more.textContent = `+ ${matches.length - 8} more compatible node types`;
        list.append(more);
      }
      suggestions.append(list);
    }
  }
  root.querySelector('[data-action="suggest"]').addEventListener('click', showSuggestions);
}
