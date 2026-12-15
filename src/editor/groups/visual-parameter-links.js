/** Visual parameter controls are an editor overlay, separate from terrain edges. */
import { raiseConnectedNodes, applyNodeStack } from "../graph/node-stack.js";
import { editorState, nodesLayer, positions, selection } from "../app/state.js";
import { groupById } from "./group-navigation.js";
import { parameterTargets, numericParameter } from "../../engine/groups/parameter-links.js";
import {
  linkGroupParameter,
  exposeParameter,
  renameExposedParameter,
  unexposeParameter,
  moveExposedParameter,
  configureExposedParameterControl,
  configureExposedParameterRange,
} from "../../engine/groups/group-parameters.js";
import { renderParameterRangeControls } from "./parameter-range-controls.js";
import { drawParameterLinkWires, createParameterLinkWire, parameterPoint, parameterPathBetween } from "./parameter-link-wires.js";
import { commitGroupEdit } from "./boundary.js";
import { render } from "../graph/node-view.js";
import { convertControlIcon } from "../../shared/control-icons.js";
import { updateWireFocus, disconnectMenu, outputDisconnectMenu, connectionTargetLabel } from "../graph/wires.js";
import { select } from "../graph/selection.js";
import { evaluate } from "../evaluation/evaluate.js";
import { normalizeScriptControls } from "../../engine/script/script-controls.js";
import { scheduleMinimap } from "../graph/minimap/minimap-view.js";
import { graphPointFromClient } from "../graph/view-transform.js";

let highlighted = null;
let armed = null;
let openControl = null;
const drafts = new Map();
const hubPositions = new Map();

const draftFor = group => drafts.get(group.id);
const activeGroup = () =>
  editorState.activeGroupId && groupById(editorState.activeGroupId);

export function renderGroupParameterHub() {
  const group = activeGroup();
  if (group) renderHub(group);
}

export function drawParameterLinks() {
  drawParameterLinkWires(activeGroup(), highlighted, (parameterId, nodeId) => {
    highlighted = parameterId;
    select(nodeId);
  }, (event, source, target) => disconnectMenu(event, "Disconnect", () => disconnectParameter(activeGroup(), target.node, target.parameter)));
}

function connectParameter(group, sourceId, target) {
  const draft = draftFor(group);
  if (sourceId !== "draft" && target.dataset.numeric !== "true") return;

  const committed = commitGroupEdit(() => {
    if (sourceId === "draft") {
      if (!draft?.name.trim()) throw new Error("Enter a parameter name.");
      const entry = exposeParameter(
        group,
        editorState.groups,
        target.dataset.parameterNode,
        target.dataset.parameterId,
      );
      renameExposedParameter(group, entry.id, draft.name);
      highlighted = entry.id;
      return;
    }

    linkGroupParameter(
      group,
      editorState.groups,
      sourceId,
      target.dataset.parameterNode,
      target.dataset.parameterId,
    );
    highlighted = sourceId;
  });
  if (committed === false) return;

  if (sourceId === "draft") drafts.delete(group.id);
  armed = null;
  render();
  select(target.dataset.parameterNode);
  evaluate();
}

function renderHub(group) {
  const hub = document.createElement("article");
  hub.className = "graph-node parameter-hub";

  const coordinates = group.nodes.map(node => positions.get(node.id)).filter(Boolean);
  const position = hubPositions.get(group.id) ?? {
    x: Math.min(0, ...coordinates.map(point => point.x)) - 260,
    y: Math.min(80, ...coordinates.map(point => point.y)),
  };
  hub.style.left = `${position.x}px`;
  hub.style.top = `${position.y}px`;
  hub.style.setProperty("--node-category-accent", "#d47777");

  const heading = document.createElement("div");
  heading.className = "node-head";
  heading.textContent = "Group Parameters";
  heading.addEventListener("pointerdown", event =>
    startHubDrag(event, heading, hub, group, position));
  hub.append(heading);

  for (const parameter of group.parameters ?? [])
    hub.append(renderHubRow(group, parameter.id, parameter.label, parameter.default, parameter));

  const draft = draftFor(group);
  if (draft) hub.append(renderHubRow(group, "draft", draft.name));

  const addParameter = document.createElement("button");
  addParameter.textContent = draft ? "Cancel new parameter" : "Add parameter";
  addParameter.addEventListener("click", () => {
    if (draft) {
      drafts.delete(group.id);
      armed = null;
    } else {
      drafts.set(group.id, { name: "New parameter" });
    }
    render();
  });
  hub.append(addParameter);
  nodesLayer.append(hub);
}

function startHubDrag(event, heading, hub, group, position) {
  if (event.button !== 0) return;
  event.preventDefault();
  event.stopPropagation();
  select(null);

  const targets = new Set((group.parameters ?? [])
    .flatMap(parameter => parameterTargets(parameter).map(target => target.node)));
  raiseConnectedNodes(positions, targets, [], null);
  applyNodeStack(nodesLayer, positions);
  updateWireFocus();
  hub.classList.add("selected");
  drawParameterLinks();

  const origin = graphPointFromClient(event.clientX, event.clientY);
  const initial = { ...position };
  const pointerId = event.pointerId;
  hub.classList.add("dragging");
  heading.setPointerCapture(pointerId);

  const move = moveEvent => {
    if (moveEvent.pointerId !== pointerId) return;
    const point = graphPointFromClient(moveEvent.clientX, moveEvent.clientY);
    position.x = initial.x + point.x - origin.x;
    position.y = initial.y + point.y - origin.y;
    hubPositions.set(group.id, position);
    hub.style.left = `${position.x}px`;
    hub.style.top = `${position.y}px`;
    drawParameterLinks();
  };
  const finish = finishEvent => {
    if (finishEvent.pointerId !== pointerId) return;
    heading.removeEventListener("pointermove", move);
    heading.removeEventListener("pointerup", finish);
    heading.removeEventListener("pointercancel", finish);
    heading.removeEventListener("lostpointercapture", finish);
    hub.classList.remove("dragging");
    scheduleMinimap();
  };

  heading.addEventListener("pointermove", move);
  heading.addEventListener("pointerup", finish);
  heading.addEventListener("pointercancel", finish);
  heading.addEventListener("lostpointercapture", finish);
}

function renderHubRow(group, id, name, value, spec) {
  const fragment = document.createDocumentFragment();
  const line = document.createElement("div");
  line.className = "parameter-hub-row";
  line.append(
    renderParameterValue(group, id, value, spec),
    renderParameterName(group, id, name),
    renderParameterSettingsButton(group, id, name),
    renderHubPort(group, id, name, spec),
  );

  fragment.append(line);
  if (id !== "draft" && isOpenControl(group, id))
    fragment.append(renderHubSettings(group, id, name, spec));
  return fragment;
}

function renderParameterValue(group, id, value, spec) {
  if (value === undefined || !numericParameter(spec)) {
    const placeholder = document.createElement("span");
    placeholder.className = "parameter-hub-pending";
    placeholder.textContent = value === undefined ? "—" : String(value);
    return placeholder;
  }

  const input = document.createElement("input");
  input.type = "number";
  input.step = "any";
  input.value = value;
  input.title = "Group default";
  input.setAttribute("aria-label", "Group default");
  input.addEventListener("change", () => {
    const parameter = group.parameters.find(item => item.id === id);
    const nextValue = Number(input.value);
    if (!input.value.trim() || !Number.isFinite(nextValue)) {
      input.value = parameter.default;
      return;
    }

    const committed = commitGroupEdit(() => configureExposedParameterRange(group, id, {
      min: parameter.min ?? null,
      max: parameter.max ?? null,
      defaultValue: nextValue,
    }));
    if (committed === false) {
      render();
      return;
    }
    render();
    evaluate();
  });
  return input;
}

function renderParameterName(group, id, name) {
  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = 60;
  input.value = name;
  input.setAttribute("aria-label", "Parameter name");
  input.addEventListener("input", () => {
    if (id === "draft") draftFor(group).name = input.value;
  });
  input.addEventListener("change", () => {
    if (id === "draft") {
      draftFor(group).name = input.value;
      return;
    }
    if (commitGroupEdit(() => renameExposedParameter(group, id, input.value)) !== false)
      render();
  });
  return input;
}

function renderParameterSettingsButton(group, id, name) {
  if (id === "draft") return document.createElement("span");

  const button = document.createElement("button");
  const opened = isOpenControl(group, id);
  button.type = "button";
  button.className = "parameter-hub-settings";
  button.textContent = "⚙";
  button.title = "Parameter settings";
  button.setAttribute("aria-label", `Settings: ${name}`);
  button.setAttribute("aria-expanded", String(opened));
  button.addEventListener("click", () => {
    openControl = opened ? null : { group: group.id, id };
    render();
  });
  return button;
}

function renderHubPort(group, id, name, spec) {
  const port = document.createElement("button");
  port.type = "button";
  port.className = "parameter-link-port";
  port.setAttribute("aria-label", `Connect ${name}`);
  port.dataset.hubSource = id;
  const targets = id === "draft" ? [] : parameterTargets(spec).filter(Boolean);
  if (id !== "draft" && targets.length) port.addEventListener("contextmenu", event => {
    const currentTargets = () => activeGroup() === group
      ? parameterTargets(group.parameters.find(p => p.id === id) ?? {}).filter(Boolean) : [];
    const disconnect = selected => {
      const live = currentTargets().filter(t => selected.some(s => s.node === t.node && s.parameter === t.parameter));
      if (!live.length) return;
      if (commitGroupEdit(() => { for (const target of live) unexposeParameter(group, target.node, target.parameter); }) !== false) { render(); evaluate(); }
    };
    const live = currentTargets();
    outputDisconnectMenu(event, live,
      target => connectionTargetLabel(target.node, target.parameter, "parameters"),
      target => disconnect([target]), () => disconnect(live));
  });
  port.title = `Connect ${name}`;
  if (id === "draft" || numericParameter(spec))
    port.addEventListener("pointerdown", event => startParameterLink(event, port, id));
  else
    port.disabled = true;
  port.addEventListener("click", event => {
    event.stopPropagation();
    armed = { group: group.id, id };
    highlighted = id;
    drawParameterLinks();
  });
  return port;
}

function isOpenControl(group, id) {
  return openControl?.group === group.id && openControl?.id === id;
}

function renderHubSettings(group, id, name, spec) {
  const controls = document.createElement("div");
  controls.className = "parameter-hub-controls";
  const index = group.parameters.findIndex(parameter => parameter.id === id);
  const moves = [[-1, "↑", "Move up"], [1, "↓", "Move down"]];

  for (const [direction, symbol, label] of moves) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = symbol;
    button.classList.add("parameter-order-button");
    convertControlIcon(button);
    button.title = label;
    button.setAttribute("aria-label", label);
    button.disabled = index + direction < 0 || index + direction >= group.parameters.length;
    button.addEventListener("click", () => {
      commitGroupEdit(() => moveExposedParameter(group, id, direction));
      render();
    });
    controls.append(button);
  }

  if (numericParameter(spec)) {
    const settings = renderSliderSettings(group, id, name, spec);
    controls.append(settings.label);
    const range = renderParameterRangeControls(group, spec, () => { render(); evaluate(); });
    range.insertBefore(settings.stepRow, range.lastElementChild);
    controls.append(range);
  }
  return controls;
}

function renderSliderSettings(group, id, name, spec) {
  const slider = document.createElement("input");
  slider.type = "checkbox";
  slider.checked = spec.slider !== false;

  const label = document.createElement("label");
  label.append(slider, " Allow slider");

  const step = document.createElement("input");
  step.type = "number";
  step.step = "any";
  step.placeholder = "Auto step";
  step.value = spec.sliderStep ?? spec.step ?? "";
  step.setAttribute("aria-label", `Step: ${name}`);

  const save = () => {
    commitGroupEdit(() => configureExposedParameterControl(group, id, {
      slider: slider.checked,
      step: step.value.trim() === "" ? null : Number(step.value),
    }));
    render();
  };
  slider.addEventListener("change", save);
  step.addEventListener("change", save);
  const stepRow = document.createElement("label");
  stepRow.append("Step size", step);
  return { label, stepRow };
}

export function renderParameterPorts(element, node, definition) {
  const group = activeGroup();
  if (!group) return;

  const parameters = group.parameters ?? [];
  const draft = draftFor(group);
  if (!parameters.length && !draft) return;

  const section = document.createElement("div");
  section.className = "parameter-link-ports";
  const scriptParameters = node.type === "script-heightmap"
    ? normalizeScriptControls(node.parameters?.scriptControls).map(control => ({
        id: `script-control:${control.id}`,
        label: control.id,
        type: control.type,
      }))
    : [];

  for (const parameter of [...definition.parameters, ...scriptParameters]) {
    if (parameter.type === "points") continue;
    // Keep every parameter visible when a draft becomes an exposed parameter.
    const owner = parameters.find(item =>
      parameterTargets(item).some(target =>
        target.node === node.id && target.parameter === parameter.id));
    section.append(renderTargetPort(group, node, parameter, owner));
  }

  if (section.children.length) element.append(section);
}

function renderTargetPort(group, node, parameter, owner) {
  const row = document.createElement("div");
  row.className = "parameter-link-port-row";

  const port = document.createElement("button");
  port.type = "button";
  port.className = "parameter-link-port";
  port.dataset.parameterNode = node.id;
  port.dataset.parameterId = parameter.id;
  port.title = owner ? `Linked to ${owner.label}` : `Connect to ${parameter.label}`;
  port.setAttribute("aria-label", port.title);
  port.dataset.linked = String(Boolean(owner));
  port.dataset.numeric = String(
    numericParameter(parameter) && !parameter.id.startsWith("script-control:"),
  );
  if (!owner) port.dataset.parameterTarget = "true";
  if (owner) bindDisconnect(port, group, node, parameter);
  port.addEventListener("click", event => {
    event.stopPropagation();
    if (!owner && armed?.group === group.id) {
      connectParameter(group, armed.id, port);
      return;
    }
    highlighted = owner?.id ?? null;
    select(node.id);
    drawParameterLinks();
  });

  const label = document.createElement("span");
  label.textContent = parameter.label;
  row.append(port, label);
  return row;
}

function disconnectParameter(group, nodeId, parameterId) {
  if (!group) return;
  if (commitGroupEdit(() => unexposeParameter(group, nodeId, parameterId)) !== false) {
    render(); select(nodeId); evaluate();
  }
}
function bindDisconnect(port, group, node, parameter) {
  port.title += " · Right-click for connection actions";
  port.addEventListener("contextmenu", event => disconnectMenu(event, "Disconnect", () => disconnectParameter(group, node.id, parameter.id)));
}

function startParameterLink(event, port, sourceId) {
  if (event.button !== 0) return;
  event.stopPropagation();
  event.preventDefault();

  const group = activeGroup();
  const pointerId = event.pointerId;
  const openedSections = [
    ...nodesLayer.querySelectorAll("details.parameter-link-ports:not([open])"),
  ];
  openedSections.forEach(section => { section.open = true; });

  const origin = parameterPoint(port);
  const wire = createParameterLinkWire();
  wire.classList.add("parameter-link-drag");
  (document.getElementById("wires-focus-overlay")
    || document.getElementById("wires-overlay"))?.append(wire);

  nodesLayer.querySelectorAll('[data-parameter-target][data-numeric="false"]')
    .forEach(target => target.style.removeProperty("opacity"));
  const incompatible = sourceId === "draft" ? [] : [...nodesLayer.querySelectorAll(
    '[data-parameter-target][data-numeric="false"]',
  )];
  incompatible.forEach(target => { target.style.opacity = "0.4"; });
  let hovered = null;
  const targetAt = pointerEvent => document.elementsFromPoint(
    pointerEvent.clientX,
    pointerEvent.clientY,
  )
    .map(element =>
      element.closest(".parameter-link-port-row")?.querySelector("[data-parameter-target]"))
    .find(target => target
      && nodesLayer.contains(target)
      && (sourceId === "draft" || target.dataset.numeric === "true"));

  const move = moveEvent => {
    if (moveEvent.pointerId !== pointerId) return;
    if (!wire.isConnected) {
      (document.getElementById("wires-focus-overlay")
        || document.getElementById("wires-overlay"))?.append(wire);
    }
    wire.setAttribute("d", parameterPathBetween(
      origin,
      graphPointFromClient(moveEvent.clientX, moveEvent.clientY),
    ));
    hovered?.classList.remove("parameter-drop-hover");
    hovered = targetAt(moveEvent);
    hovered?.classList.add("parameter-drop-hover");
  };

  const finish = finishEvent => {
    if (finishEvent.pointerId !== undefined && finishEvent.pointerId !== pointerId) return;
    const target = finishEvent.type === "pointerup" ? targetAt(finishEvent) : null;
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", finish, true);
    window.removeEventListener("pointercancel", finish, true);
    window.removeEventListener("keydown", cancel);
    window.removeEventListener("blur", finish);
    wire.remove();
    incompatible.forEach(target => { target.style.removeProperty("opacity"); });
    hovered?.classList.remove("parameter-drop-hover");
    if (port.hasPointerCapture?.(pointerId)) port.releasePointerCapture(pointerId);
    openedSections.forEach(section => { section.open = false; });
    if (activeGroup() !== group) return;

    if (!target) {
      const isClick = finishEvent.type === "pointerup"
        && Math.hypot(finishEvent.clientX - event.clientX, finishEvent.clientY - event.clientY) < 6;
      if (isClick) {
        armed = { group: group.id, id: sourceId };
        incompatible.forEach(target => { target.style.opacity = "0.4"; });
        highlighted = sourceId;
        port.classList.add("parameter-drop-hover");
        drawParameterLinks();
      }
      return;
    }
    connectParameter(group, sourceId, target);
  };
  const cancel = keyEvent => {
    if (keyEvent.key !== "Escape") return;
    armed = null;
    finish(keyEvent);
  };

  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", finish, true);
  window.addEventListener("pointercancel", finish, true);
  window.addEventListener("keydown", cancel);
  window.addEventListener("blur", finish);
  port.setPointerCapture?.(pointerId);
  move(event);
}

let eventsInitialized = false;
export function initializeParameterLinkEvents() {
  if (eventsInitialized) return;
  document.addEventListener("hannes:node-selection-changed", () => {
    const group = activeGroup();
    if (!group) return;
    const matches = (group.parameters ?? []).filter(parameter =>
      parameterTargets(parameter).some(target => target.node === editorState.selected));
    if (!matches.some(parameter => parameter.id === highlighted))
      highlighted = matches.length === 1 ? matches[0].id : null;
    drawParameterLinks();
  });
  
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !armed) return;
    armed = null;
    nodesLayer.querySelectorAll('[data-parameter-target][data-numeric="false"]')
      .forEach(target => target.style.removeProperty("opacity"));
    nodesLayer.querySelectorAll(".parameter-hub .parameter-drop-hover")
      .forEach(element => element.classList.remove("parameter-drop-hover"));
  });
  eventsInitialized = true;
}

