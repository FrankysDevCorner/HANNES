import { suggestNodes } from "../../editor/graph/context-menu/suggestions.js";
import { availableDefinitions } from "../../editor/graph/palette/node-catalog.js";
import { visibleGraph } from "../../editor/groups/group-navigation.js";
import { editorState, positions } from "../../editor/app/state.js";
import { defAt, nodeAt, createNode, connect } from "../../editor/graph/model.js";
import { beginHistoryBatch, endHistoryBatch } from "../../editor/project/history-controller.js";

export function bindSuggestions(root, message, { isVisible, showPanel }) {
  // Suggestions use the editor's normal creation and connection validation.
  let selectedPort = null;
  const suggestions = root.querySelector('.hannes-suggestions');
  document.addEventListener('terraforge:port-select', event => {
    const { node, port, side } = event.detail || {};
    if (!isVisible() || !node || !port || !['input', 'output'].includes(side)) return;
    selectedPort = { node, port, side, graph: visibleGraph() };
  });
  function showSuggestions() {
    suggestions.replaceChildren();
    suggestions.hidden = false;
    const selected = selectedPort && selectedPort.graph === visibleGraph() && defAt(selectedPort.node) ? selectedPort : null;
    const nodeId = selected?.node || editorState.selected;
    const definition = nodeId && defAt(nodeId);
    if (!definition) {
      message.textContent = 'Select a node or click a port first. Even I need a starting point.';
      suggestions.hidden = true;
      return;
    }
    const sourceGraph = visibleGraph();
    const matches = suggestNodes(nodeAt(nodeId), definition, availableDefinitions(), visibleGraph(), Boolean(editorState.activeGroupId), selected ? {id:selected.port, side:selected.side} : null);
    selectedPort = null;
    message.textContent = matches.length ? 'A few useful next steps for your graph.' : 'No curated suggestion here. Use the node picker to explore compatible nodes.';
    const list = document.createElement('div');
    list.className = 'hannes-suggestion-list';
    for (const def of matches) {
        const port = {id:def.port, side:def.side};
        const matchingPorts = [{id:def.targetPort}];
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'hannes-suggestion-add';
        item.textContent = `＋ ${def.label} — ${def.reason}`;
        item.title = def.reason;
        item.addEventListener('click', () => {
          // Keep the source captured when suggestions were shown: createNode changes selection.
          if (visibleGraph() !== sourceGraph || !defAt(nodeId) || !visibleGraph().nodes.some(n => n.id === nodeId)) { message.textContent = 'The source node is no longer available.'; return; }
          if (port.side === "input" && visibleGraph().connections.some(e => e.to.node === nodeId && e.to.input === port.id)) { message.textContent = "This input is already connected."; return; }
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
    suggestions.append(list);
  }
  root.querySelector('[data-action="suggest"]').addEventListener('click', showSuggestions);
}
