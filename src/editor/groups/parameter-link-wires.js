import { placeWire } from "../graph/node-stack.js";
import { nodesLayer, positions, selection } from "../app/state.js";
import { parameterTargets } from "../../engine/groups/parameter-links.js";
import { graphPointFromClient } from "../graph/view-transform.js";

const wireLayer = () => document.getElementById("wires-overlay");
const focusLayer = () => document.getElementById("wires-focus-overlay");

export function parameterPoint(element) {
  const rect = element.getBoundingClientRect();
  return graphPointFromClient(rect.left + rect.width / 2, rect.top + rect.height / 2);
}

export function parameterPathBetween(start, end) {
  const bend = Math.max(35, Math.abs(end.x - start.x) * 0.45);
  return `M${start.x},${start.y} C${start.x + bend},${start.y} ${end.x - bend},${end.y} ${end.x},${end.y}`;
}

export function createParameterLinkWire() {
  const wire = document.createElementNS("http://www.w3.org/2000/svg", "path");
  wire.setAttribute("class", "parameter-link-wire");
  return wire;
}

export function drawParameterLinkWires(group, highlighted, onSelectWire, onDisconnectWire) {
  const layer = wireLayer();
  if (!layer) return;

  const focus = focusLayer();
  document.querySelectorAll(".parameter-wire-hit-layer").forEach(layer => layer.remove());
  document.querySelectorAll(".stacked-wire:has(.parameter-link-wire)").forEach(wire => wire.remove());
  for (const svg of [layer, focus])
    svg?.querySelectorAll(".parameter-link-wire:not(.parameter-link-drag)").forEach(wire => wire.remove());

  const hub = nodesLayer.querySelector(".parameter-hub");
  const hubFocused = Boolean(hub?.classList.contains("selected"));
  for (const node of nodesLayer.querySelectorAll(".graph-node"))
    node.classList.remove("parameter-neighbor");
  if (!group) return;

  const rankedNodes = [...nodesLayer.querySelectorAll(".graph-node[data-id]")];
  const targets = new Set((group.parameters ?? []).flatMap(parameter =>
    parameterTargets(parameter).map(target => target.node)));
  const focusedTargets = rankedNodes.filter(node =>
    selection.has(node.dataset.id) && targets.has(node.dataset.id));

  if (hub) {
    if (hubFocused) {
      const highestZIndex = Math.max(4, ...rankedNodes.map(node => Number(node.style.zIndex) || 0));
      hub.style.zIndex = String(highestZIndex + 4);
    } else if (focusedTargets.length) {
      const lowestTargetZIndex = Math.min(...focusedTargets.map(node => Number(node.style.zIndex) || 4));
      hub.style.zIndex = String(lowestTargetZIndex - 2);
    } else {
      hub.style.removeProperty("z-index");
    }
  }

  const targetPorts = [...nodesLayer.querySelectorAll("[data-parameter-node]")];
  const findTargetPort = target => targetPorts.find(port =>
    port.dataset.parameterNode === target.node
    && port.dataset.parameterId === target.parameter);
  const hubPorts = [...nodesLayer.querySelectorAll("[data-hub-source]")];

  for (const source of group.parameters ?? []) {
    const sourcePort = hubPorts.find(port => port.dataset.hubSource === source.id);
    if (!sourcePort) continue;

    for (const target of parameterTargets(source)) {
      const targetPort = findTargetPort(target);
      if (!targetPort) continue;

      const targetNode = targetPort.closest(".graph-node");
      if (hubFocused && !selection.has(target.node))
        targetNode?.classList.add("parameter-neighbor");
      if (selection.has(target.node) && !hubFocused)
        hub?.classList.add("parameter-neighbor");

      const wire = createParameterLinkWire();
      wire.setAttribute("d", parameterPathBetween(
        parameterPoint(sourcePort),
        parameterPoint(targetPort),
      ));
      if (highlighted === source.id) wire.classList.add("highlighted");
      wire.addEventListener("click", event => {
        event.stopPropagation();
        onSelectWire(source.id, target.node);
      });
      const hit = wire.cloneNode();
      hit.setAttribute("class", "wire-hit");
      hit.setAttribute("stroke", "transparent");
      hit.setAttribute("stroke-width", "15");
      hit.setAttribute("fill", "none");
      hit.addEventListener("contextmenu", event => onDisconnectWire(event, source, target));
      hit.addEventListener("click", event => { event.stopPropagation(); onSelectWire(source.id, target.node); });
      wire.addEventListener("contextmenu", event => onDisconnectWire(event, source, target));
      placeWire(wire, hubFocused || selection.has(target.node), hit);
      hit.parentElement.classList.add("parameter-wire-hit-layer");
    }
  }
}
