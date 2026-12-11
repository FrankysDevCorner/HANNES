import { styleFocusedOverlap } from "./wire-overlaps.js";
import { portAtPoint } from "../../shared/control-polish.js";
import { uiScale } from "../../shared/ui-scale.js";
import { placeWire, applyNodeStack } from "./node-stack.js";
import { connectedNeighbors } from "./connection-focus.js";
import { drawParameterLinks } from "../groups/visual-parameter-links.js";
/** Ports, wire drawing and node dragging. */
import {
  GROUP_INPUT_ID,
  GROUP_OUTPUT_ID,
  content,
  defs,
  nodesLayer,
  positions,
  selection,
  editorState,
  wires,
} from "../app/state.js";
import { evaluate } from "../evaluation/evaluate.js";
import { connectBoundary, commitGroupEdit } from "../groups/boundary.js";
import { groupById, visibleGraph } from "../groups/group-navigation.js";
import { captureHistory, commitHistory } from "../project/history-controller.js";
import { scheduleMinimap } from "./minimap/minimap-view.js";
import { connect, defAt, nodeAt, isBoundaryId, portKey, setMessage, uid } from "./model.js";
import { render } from "./node-view.js";
import { select } from "./selection.js";
import { graphPointFromClient } from "./view-transform.js";

function portCenter(dot) {
  const r = dot.getBoundingClientRect();
  return graphPointFromClient(r.left + r.width / 2, r.top + r.height / 2);
}

export function disconnectMenu(event, label, run) {
  const sections = Array.isArray(label) ? label : [{ id: "connection", items: [{ id: "connection.disconnect", label, icon: "disconnect", run }] }];
  event.preventDefault();
  event.stopPropagation();
  event.currentTarget.dispatchEvent(new CustomEvent("terraforge:disconnect-menu", {
    bubbles: true, detail: { clientX: event.clientX, clientY: event.clientY, sections },
  }));
}

// Use the same menu layout for terrain and parameter outputs.
export function outputDisconnectMenu(event, targets, describe, disconnect, disconnectAll) {
  if (!targets.length) return;
  if (targets.length === 1) return disconnectMenu(event, "Disconnect", () => disconnect(targets[0]));
  const labels = targets.map(describe);
  disconnectMenu(event, [
    {
      id: "connection-targets", title: "Disconnect from", items: targets.map((target, index) => ({
        id: `connection.target.${index}`, icon: "disconnect",
        label: labels[index] + (labels.filter(label => label === labels[index]).length > 1 ? ` (${index + 1})` : ""),
        run: () => disconnect(target),
      }))
    },
    {
      id: "connection-all", items: [{
        id: "connection.all", icon: "disconnect", danger: true,
        label: `Disconnect all (${targets.length})`, run: disconnectAll
      }]
    },
  ]);
}

export function connectionTargetLabel(nodeId, portId, kind = "inputs") {
  const node = nodeAt(nodeId);
  const definition = defAt(nodeId);
  const name = node?.title?.trim() || definition?.label || nodeId;
  const port = definition?.[kind]?.find(p => p.id === portId);
  return `${name} · ${port?.label || portId}`;
}

function disconnectEdges(graph, matches) {
  if (visibleGraph() !== graph || !graph.connections.some(matches)) return;
  if (commitGroupEdit(() => {
    graph.connections = graph.connections.filter(c => !matches(c));
  }) === false) return;
  editorState.pending = null;
  render();
  evaluate();
}

export function attachPortInteraction(dot, id, port, side) {
  dot.addEventListener("contextmenu", event => {
    const graph = visibleGraph();
    const matches = side === "input" ? c => c.to.node === id && c.to.input === port : c => c.from.node === id && c.from.output === port;
    const targets = graph.connections.filter(matches);
    if (!targets.length) return;
    if (side === "input") return disconnectMenu(event, "Disconnect", () => disconnectEdges(graph, matches));
    outputDisconnectMenu(event, targets,
      edge => connectionTargetLabel(edge.to.node, edge.to.input),
      edge => disconnectEdges(graph, c => matches(c) && c.to.node === edge.to.node && c.to.input === edge.to.input),
      () => disconnectEdges(graph, matches));
  });
  dot.addEventListener("click", (event) => {
    event.stopPropagation();
    if (performance.now() < editorState.suppressPortClickUntil) return;
    // A simple click opens a type-filtered node picker; dragging still connects ports.
    editorState.pending = null;
    dot.dispatchEvent(new CustomEvent("terraforge:port-select", {
      bubbles: true,
      detail: { node: id, port, side, clientX: event.clientX, clientY: event.clientY },
    }));
  });
  dot.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const sx = event.clientX,
      sy = event.clientY;
    const origin = portCenter(dot);
    let dragging = false,
      temporary = null,
      hovered = null;
    const opposite = side === "input" ? "output" : "input";
    function clearHover() {
      if (hovered) {
        hovered.classList.remove("connect-target");
        hovered = null;
      }
    }
    function targetAt(x, y) {
      const target = portAtPoint(x, y);
      if (!target || target === dot || target.dataset.side !== opposite) return null;
      const targetId = target.dataset.port;
      const sourceDef = defAt(id);
      const sourcePort = (side === "output" ? sourceDef?.outputs : sourceDef?.inputs)?.find(
        (p) => p.id === port,
      );
      const otherNode = target.closest(".graph-node")?.dataset.id;
      const otherPort = (
        opposite === "output" ? defAt(otherNode)?.outputs : defAt(otherNode)?.inputs
      )?.find((p) => portKey(otherNode, p.id) === targetId);
      return otherNode !== id && sourcePort && otherPort && sourcePort.type === otherPort.type
        ? target
        : null;
    }
    function move(e) {
      if (!dragging && Math.hypot(e.clientX - sx, e.clientY - sy) < 5) return;
      if (!dragging) {
        dragging = true;
        editorState.pending = null;
        temporary = document.createElementNS("http://www.w3.org/2000/svg", "path");
        temporary.setAttribute("class", "connection-drag-wire");
        temporary.setAttribute("fill", "none");
        temporary.setAttribute("stroke", "#86d9f4");
        temporary.setAttribute("stroke-width", "3");
        temporary.setAttribute("stroke-dasharray", "7 4");
        temporary.setAttribute("pointer-events", "none");
        (document.getElementById("wires-focus-overlay") || wires).append(temporary);
        dot.classList.add("connecting");
      }
      const end = graphPointFromClient(e.clientX, e.clientY);
      const a = side === "output" ? origin : end,
        b = side === "output" ? end : origin;
      const bend = Math.max(45, Math.abs(b.x - a.x) * 0.45);
      temporary.setAttribute(
        "d",
        `M${a.x},${a.y} C${a.x + bend},${a.y} ${b.x - bend},${b.y} ${b.x},${b.y}`,
      );
      const next = targetAt(e.clientX, e.clientY);
      if (next !== hovered) {
        clearHover();
        hovered = next;
        if (hovered) hovered.classList.add("connect-target");
      }
    }
    function finish(e) {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", onKey);
      if (!dragging) return;
      const target = e.type === "pointerup" ? targetAt(e.clientX, e.clientY) : null;
      editorState.suppressPortClickUntil = performance.now() + 350;
      clearHover();
      dot.classList.remove("connecting");
      temporary?.remove();
      if (!target) {
        setMessage("Connection cancelled.");
        return;
      }
      const otherId = target.closest(".graph-node")?.dataset.id;
      const otherPortKey = target.dataset.port;
      const otherDef = defAt(otherId);
      const candidates = opposite === "input" ? otherDef?.inputs : otherDef?.outputs;
      const otherPort = candidates?.find((p) => portKey(otherId, p.id) === otherPortKey)?.id;
      if (!otherPort) return;
      const from = side === "output" ? { node: id, port } : { node: otherId, port: otherPort };
      const to = side === "input" ? { node: id, port } : { node: otherId, port: otherPort };
      if (editorState.activeGroupId && (isBoundaryId(from.node) || isBoundaryId(to.node)))
        connectBoundary(from, to);
      else connect(from.node, from.port, to.node, to.port);
    }
    function cancel(e) {
      finish(e);
    }
    function onKey(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        finish({ type: "pointercancel" });
      }
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", cancel);
  });
}

function portClick(id, port, side) {
  if (!editorState.pending) {
    editorState.pending = { node: id, port, side };
    render();
    setMessage("Choose a compatible port on another node.");
    return;
  }
  const first = editorState.pending;
  if (first.side === side) {
    editorState.pending = { node: id, port, side };
    render();
    return;
  }
  const from = side === "output" ? { node: id, port } : first;
  const to = side === "input" ? { node: id, port } : first;
  if (editorState.activeGroupId && (isBoundaryId(from.node) || isBoundaryId(to.node))) {
    connectBoundary(from, to);
    return;
  }
  connect(from.node, from.port, to.node, to.port);
}

// Reuse SVG elements while the graph topology and port DOM stay unchanged.
// In particular, pointermove must not recreate hit paths or their listeners.
let wireCache = [];
let cachedGraph = null;
let cachedGroup = null;

export function drawWires({ dragging = false, movedNodeIds = null } = {}) {
  if (!content.getClientRects().length) return;
  if (!dragging) scheduleMinimap();
  const overlay = document.getElementById("wires-overlay");
  const focusOverlay = document.getElementById("wires-focus-overlay");
  // Display paths and hit paths share a dynamically ranked SVG layer.
  // Reuse overlay paths during dragging to avoid rebuilding the SVG tree.
  const box = content.getBoundingClientRect();
  const visualZoom = editorState.viewport.zoom * uiScale();
  const graph = visibleGraph();
  const allConnections = [...graph.connections];
  // Index ports once per redraw instead of querying the entire node tree for every wire.
  const portIndex = new Map();
  // During a drag, cached port elements remain valid. Avoid scanning the DOM
  // for every frame; the final redraw still validates the full topology.
  if (dragging && movedNodeIds && cachedGraph === graph &&
    cachedGroup === editorState.activeGroupId && wireCache.length) {
    for (const entry of wireCache) {
      if (entry.from) portIndex.set(`output:${portKey(entry.connection.from.node, entry.connection.from.output)}`, entry.from);
      if (entry.to) portIndex.set(`input:${portKey(entry.connection.to.node, entry.connection.to.input)}`, entry.to);
    }
  } else {
    for (const port of nodesLayer.querySelectorAll(".port")) {
      portIndex.set(`${port.dataset.side}:${port.dataset.port}`, port);
    }
  }
  if (editorState.activeGroupId) {
    const group = groupById(editorState.activeGroupId);
    for (const p of group.inputs)
      allConnections.push({ from: { node: GROUP_INPUT_ID, output: p.id }, to: p.to });
    for (const p of group.outputs)
      allConnections.push({ from: p.from, to: { node: GROUP_OUTPUT_ID, input: p.id } });
  }
  const sameTopology = cachedGraph === graph && cachedGroup === editorState.activeGroupId &&
    wireCache.length === allConnections.length &&
    allConnections.every((c, i) => (wireCache[i].connection === c || (editorState.activeGroupId &&
      wireCache[i].key === `${c.from.node}:${c.from.output}>${c.to.node}:${c.to.input}`)) &&
      wireCache[i].from === portIndex.get(`output:${portKey(c.from.node, c.from.output)}`) &&
      wireCache[i].to === portIndex.get(`input:${portKey(c.to.node, c.to.input)}`));
  if (!sameTopology) {
    for (const entry of wireCache) {
      entry.display?.closest(".stacked-wire")?.remove();
      entry.hit?.closest(".stacked-wire-hit")?.remove();
    }
    wires.replaceChildren();
    overlay?.replaceChildren();
    focusOverlay?.replaceChildren();
    wireCache = [];
    cachedGraph = graph;
    cachedGroup = editorState.activeGroupId;
  }
  const nodeIndex = new Map(graph.nodes.map((n) => [n.id, n]));
  const selectiveDrag = dragging && movedNodeIds && sameTopology;
  for (const [index, c] of allConnections.entries()) {
    if (selectiveDrag && !movedNodeIds.has(c.from.node) && !movedNodeIds.has(c.to.node)) continue;
    const a = portIndex.get(`output:${portKey(c.from.node, c.from.output)}`);
    const b = portIndex.get(`input:${portKey(c.to.node, c.to.input)}`);
    if (!a || !b) continue;
    const ar = a.getBoundingClientRect(),
      br = b.getBoundingClientRect();
    const x1 = (ar.left + ar.width / 2 - box.left) / visualZoom,
      y1 = (ar.top + ar.height / 2 - box.top) / visualZoom;
    const x2 = (br.left + br.width / 2 - box.left) / visualZoom,
      y2 = (br.top + br.height / 2 - box.top) / visualZoom;
    const path = sameTopology ? wireCache[index].path :
      document.createElementNS("http://www.w3.org/2000/svg", "path");
    const bend = Math.max(45, Math.abs(x2 - x1) * 0.45);
    path.setAttribute("d", `M${x1},${y1} C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}`);
    const source = nodeIndex.get(c.from.node);
    const disabled = source?.type.startsWith("reroute-") && source.parameters?.enabled === false;
    path.setAttribute("stroke", disabled ? "#a37b70" : "#8dc7a3");
    if (disabled) path.setAttribute("stroke-dasharray", "6 5");
    path.setAttribute("stroke-width", "3");
    path.setAttribute("fill", "none");
    if (!sameTopology && graph.connections.includes(c)) {
      const hit = path.cloneNode();
      hit.classList.add("wire-hit");
      hit.setAttribute("stroke", "transparent");
      hit.setAttribute("stroke-width", "15");
      hit.addEventListener("contextmenu", event => disconnectMenu(event, "Disconnect", () => disconnectEdges(graph, edge => edge.from.node === c.from.node && edge.from.output === c.from.output && edge.to.node === c.to.node && edge.to.input === c.to.input)));
      hit.addEventListener("dblclick", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const type = defAt(c.from.node)?.outputs.find((p) => p.id === c.from.output)?.type;
        if (!defs.has(`reroute-${type}`)) return;
        const before = captureHistory(),
          working = visibleGraph(),
          id = uid();
        working.nodes.push({ id, type: `reroute-${type}`, parameters: { enabled: true } });
        positions.set(id, {
          x: graphPointFromClient(event.clientX, event.clientY).x - 60,
          y: graphPointFromClient(event.clientX, event.clientY).y - 20,
        });
        working.connections = working.connections.flatMap((edge) =>
          edge === c
            ? [
              { from: c.from, to: { node: id, input: "in" } },
              { from: { node: id, output: "out" }, to: c.to },
            ]
            : [edge],
        );
        render();
        select(id);
        evaluate();
        commitHistory(before);
      });
      wires.append(hit);
      wireCache.push({ connection: c, key: `${c.from.node}:${c.from.output}>${c.to.node}:${c.to.input}`, from: a, to: b, path, hit });
    } else if (!sameTopology) {
      wireCache.push({ connection: c, key: `${c.from.node}:${c.from.output}>${c.to.node}:${c.to.input}`, from: a, to: b, path, hit: null });
    }
    if (sameTopology) {
      wireCache[index].hit?.setAttribute("d", path.getAttribute("d"));
      wireCache[index].display?.setAttribute("d", path.getAttribute("d"));
      if (wireCache[index].display) {
        wireCache[index].display.setAttribute("stroke", path.getAttribute("stroke"));
        if (disabled) wireCache[index].display.setAttribute("stroke-dasharray", "6 5");
        else wireCache[index].display.removeAttribute("stroke-dasharray");
      }
    } else {
      wires.append(path);
      if (overlay) {
        const display = path.cloneNode();
        display.setAttribute("pointer-events", "none");

        overlay.append(display);
        path.setAttribute("visibility", "hidden");
        wireCache[wireCache.length - 1].display = display;
      }
    }
  }
  updateWireFocus();
  drawParameterLinks();
}

// Move existing display and hit paths together without rebuilding listeners.
export function updateWireFocus() {
  const normal = document.getElementById("wires-overlay");
  const focus = document.getElementById("wires-focus-overlay");
  if (!normal || !focus) return;
  applyNodeStack(nodesLayer, positions, selection);
  const neighbors = connectedNeighbors(selection, wireCache.map(entry => entry.connection));
  for (const node of nodesLayer.querySelectorAll(".graph-node")) {
    node.classList.toggle("data-neighbor", neighbors.has(node.dataset.id));
  }
  const bodies = [...nodesLayer.querySelectorAll(".graph-node")].map(node => ({
    rank: Number(node.style.zIndex), x: node.offsetLeft, y: node.offsetTop,
    width: node.offsetWidth, height: node.offsetHeight
  }));
  for (const { connection, display, hit } of wireCache) {
    if (!display) continue;
    const focused = selection.has(connection.from.node) || selection.has(connection.to.node);
    const layer = placeWire(display, focused, hit);
    styleFocusedOverlap(layer, display, focused ? bodies.filter(body => body.rank < Number(layer.style.zIndex)) : []);
  }
}
let eventsInitialized = false;
export function initializeWireEvents() {
  if (eventsInitialized) return;
  document.addEventListener('terraforge:node-selection-changed', updateWireFocus);
  eventsInitialized = true;
}


export function startDrag(event, id, element) {
  if (event.button !== 0) return;
  if (event.ctrlKey || event.metaKey) return; // modifier-click is handled by the selection handler
  event.preventDefault();
  if (!selection.has(id)) select(id);
  const before = captureHistory();
  const sx = event.clientX,
    sy = event.clientY;
  // Freeze the selected nodes and their starting positions for this drag.
  const targets = [...selection]
    .map((nodeId) => ({
      position: positions.get(nodeId),
      element: [...nodesLayer.children].find((el) => el.dataset.id === nodeId),
    }))
    .filter((target) => target.position && target.element)
    .map((target) => ({
      ...target,
      x: target.position.x,
      y: target.position.y,
    }));
  let moved = false;
  const movedNodeIds = new Set([...selection]);
  let wireFrame = 0;
  const scheduleDragWires = () => {
    if (!wireFrame) wireFrame = requestAnimationFrame(() => {
      wireFrame = 0;
      drawWires({ dragging: true, movedNodeIds });
    });
  };
  element.classList.add("dragging");
  const move = (e) => {
    const dx = (e.clientX - sx) / (editorState.viewport.zoom * uiScale()),
      dy = (e.clientY - sy) / (editorState.viewport.zoom * uiScale());
    if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) < 3) return;
    moved = true;
    for (const target of targets) {
      target.position.x = target.x + dx;
      target.position.y = target.y + dy;
      target.element.style.left = target.position.x + "px";
      target.element.style.top = target.position.y + "px";
    }
    scheduleDragWires();
  };
  const up = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    element.classList.remove("dragging");
    if (wireFrame) {
      cancelAnimationFrame(wireFrame);
      wireFrame = 0;
    }
    if (moved) drawWires();
    if (moved) {
      element.dataset.suppressDragClick = "1";
      // Some browsers suppress click after pointer drag; clear stale suppression.
      setTimeout(() => {
        delete element.dataset.suppressDragClick;
      }, 0);
      commitHistory(before);
    }
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}
