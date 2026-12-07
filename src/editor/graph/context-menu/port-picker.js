import { editorState } from "../../app/state.js";
import { decorateContextAction } from "../../shared/menus/action-icons.js";
import { connect, createNode, defAt } from "../model.js";
import { sortNodeDefinitions } from "../node-sorting.js";
import { availableDefinitions } from "../palette/node-catalog.js";

function portOf({ node, side, port }) {
  const definition = defAt(node);
  return (side === "output" ? definition?.outputs : definition?.inputs)?.find(item => item.id === port);
}

export function renderPortChoices(container, query, request, position, close) {
  const output = request.side === "output";
  const selected = portOf(request);
  const candidatePorts = definition => output ? definition.inputs : definition.outputs;
  const term = query.trim().toLowerCase();
  const entries = selected ? sortNodeDefinitions(availableDefinitions()).filter(definition =>
    definition.type !== "seamless-terrain-output" &&
    (!editorState.activeGroupId || !["output", "seamless-terrain"].includes(definition.type)) &&
    candidatePorts(definition)?.some(port => port.type === selected.type) &&
    [definition.label, definition.type, definition.description || ""].join(" ").toLowerCase().includes(term),
  ) : [];

  container.replaceChildren();
  for (const definition of entries) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = definition.label;
    button.title = definition.description || definition.type;
    button.className = "compatible-node-choice";
    decorateContextAction(button, "node");
    button.onclick = () => {
      const current = portOf(request);
      const target = candidatePorts(definition)?.find(port => port.type === current?.type);
      if (!target) return;
      const id = createNode(definition.type, position.x, position.y);
      if (typeof id !== "string") return;
      close();
      if (output) connect(request.node, request.port, id, target.id);
      else connect(id, target.id, request.node, request.port);
    };
    container.append(button);
  }
  if (!entries.length) {
    const empty = document.createElement("p");
    empty.className = "node-category-empty";
    empty.textContent = "No compatible nodes.";
    container.append(empty);
  }
}
