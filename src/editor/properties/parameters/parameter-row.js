import { renderVisualHelp } from "./visual-help.js";
import {styles} from "../../../engine/nodes/materials/stylized-material/presets.js";
import { authoringParameterDefault } from "../../project/terrain-resolution.js";
import { renderScriptExamples } from "../script/script-workshop-ui.js";
import { availableGrids, composerPorts, editableGrids } from "../../../engine/nodes/compositing/terrain-composer/definition.js";
import { nativeEligibility } from "../../../engine/resolution/native-capabilities.js";
import { editorState } from "../../app/state.js";
import { evaluate } from "../../evaluation/evaluate.js";
import { setMessage } from "../../graph/model.js";
import { render } from "../../graph/node-view.js";
import { showProperties } from "../../graph/selection.js";
import { commitGroupEdit } from "../../groups/boundary.js";
import { groupById, visibleGraph } from "../../groups/group-navigation.js";
import { normalizeParameterValue, parameterControlSpec } from "./parameter-controls.js";
import { renderGroupExposure } from "../groups/parameter-exposure.js";
import { renderRangeNote, renderParameterSlider } from "./numeric-controls.js";

/** One parameter row: label, input control, slider, range note, expose toggle and reset. */
export function renderParameterRow(id, pane, node, p) {
  const wrap = document.createElement("div");
  wrap.className = p.type === "text" ? "property property-long-field" : "property property-compact-field";
  if (editorState.activeGroupId && !(node.type === "terrain-composer" && ["gridSize","tileResolution"].includes(p.id))) {
    renderGroupExposure(id, p, wrap);
  }
  const label = document.createElement("span");
  label.className = "property-caption";
  const caption = document.createElement("label");
  caption.textContent = p.label;
  caption.htmlFor = "inspector-field-" + p.id;
  label.append(caption);
  wrap.append(label);
  const spec = parameterControlSpec(p);
  let input;
  if (p.type === "boolean") {
    input = document.createElement("input");
    wrap.classList.add("property-boolean");
    input.type = "checkbox";
    input.checked = !!(node.parameters[p.id] ?? p.default);
  } else if (p.type === "text") {
    input = document.createElement("textarea");
    input.rows = node.type === 'script-heightmap' ? 12 : 3;
    input.maxLength = node.type === 'script-heightmap' ? 65536 : 512;
    if (node.type === 'script-heightmap') { input.spellcheck = false; input.style.fontFamily = 'monospace'; input.style.minHeight = '180px'; }
    input.value = node.parameters[p.id] ?? p.default;
  } else if (p.type === "enum") {
    input = document.createElement("select");
    for (const option of p.options) {
      const el = document.createElement("option");
      el.value = option;
      el.textContent = ["resolutionMode","maskResolution","outputResolution"].includes(p.id)
        ? option === "Input" ? "From input" : /^\d+$/.test(option) ? option + " px" : option
        : option;
      input.append(el);
    }
    input.value = node.parameters[p.id] ?? p.default;
    if (node.type === 'terrain-composer' && p.id === 'gridSize') {
      const allowed = availableGrids(node.parameters.tileResolution);
      for (const option of [...input.options]) {
        if (!editableGrids(node.parameters.gridSize).includes(option.value)) { option.remove(); continue; }
        option.disabled = !allowed.includes(option.value);
        option.textContent = `${option.value} × ${option.value}${option.value === "8" ? " (legacy)" : ""}`;
      }
      const note = document.createElement('small');
      const size = Number(node.parameters.tileResolution)*Number(node.parameters.gridSize);
      note.textContent = `Output: ${size} × ${size}`;
      wrap.append(note);
    }
    if (node.type === 'resolution-resample' && p.id === 'mode') {
      const eligibility = nativeEligibility(visibleGraph(), node.id);
      const nativeOption = [...input.options].find(option => option.value === 'native');
      if (nativeOption) {
        nativeOption.disabled = !eligibility.allowed;
        nativeOption.textContent = eligibility.allowed ? 'native' : 'native (unavailable)';
        nativeOption.title = eligibility.reason;
      }
      const note = document.createElement('small');
      note.textContent = eligibility.allowed ? 'Native: supported upstream chain (A).' : `Native disabled: ${eligibility.reason}. Use Existing.`;
      wrap.append(note);
    }
  } else {
    input = document.createElement("input");
    input.type = "number";
    input.value = node.parameters[p.id] ?? p.default;
    input.step = p.type === "number" ? "any" : spec.step;
    if (spec.min !== undefined) input.min = spec.min;
    if (spec.max !== undefined) input.max = spec.max;
  }
  input.id = caption.htmlFor;
  input.setAttribute("aria-label", p.label);
  // Number inputs commit after a short idle period, without requiring blur/Tab.
  // The native change event still commits immediately on blur; a pending timer
  // is cleared so a single edit never produces two history entries.
  let commitTimer = null;
  const commitParameter = () => {
    if (commitTimer !== null) {
      clearTimeout(commitTimer);
      commitTimer = null;
    }
    if (!input.isConnected) return;
    // While a number is incomplete (e.g. "-" or "1e"), wait for a valid value.
    if (input.type === "number" && (input.value.trim() === "" || input.validity.badInput)) return;
    const previous = node.parameters[p.id] ?? p.default;
    if (input.type === "number" && !input.validity.valid) return;
    const value =
      p.type === "boolean"
        ? input.checked
        : p.type === "enum" || p.type === "text"
          ? input.value
          : Number(input.value);
    if (Object.is(value, previous)) return;
    if (node.type === 'terrain-composer' && ['gridSize','tileResolution'].includes(p.id)) {
      const nextSize = p.id === 'tileResolution' ? value : node.parameters.tileResolution;
      const nextGrid = p.id === 'gridSize' ? value : node.parameters.gridSize;
      const ports = new Set(composerPorts(nextGrid).map(port => port.id));
      const connected = visibleGraph().connections.some(c => c.to.node === id && !ports.has(c.to.input));
      const exposed = editorState.activeGroupId && groupById(editorState.activeGroupId).inputs.some(c => c.to.node === id && !ports.has(c.to.input));
      if (!editableGrids(node.parameters.gridSize).includes(String(nextGrid)) || !availableGrids(nextSize).includes(String(nextGrid)) || connected || exposed) {
        input.value = previous;
        const slider = wrap.querySelector('input[type="range"]');
        if (slider) slider.value = previous;
        setMessage('Terrain Composer: choose a compatible grid and disconnect or unexpose affected inputs first.', true);
        return;
      }
    }
    const ok = commitGroupEdit(() => {
      if (p.type === "number" || p.type === "integer") normalizeParameterValue(p, value);
      if (node.type === "building-pad" && p.id === "target" && value === "Manual") {
        const sample = editorState.padSample;
        if (sample?.node === node && Number.isFinite(sample.height))
          node.parameters.height = Number(sample.height.toFixed(6));
      }
      if(node.type==="water-body"&&p.id==="mode"&&(previous==="Manual region")!==(value==="Manual region"))
        node.parameters.points=[];
      node.parameters[p.id] = value;
      if(node.type === "stylized-material" && p.id === "style") Object.assign(node.parameters, styles[value]);
    });
    if (ok === false) {
      node.parameters[p.id] = previous;
      if (p.type === "boolean") input.checked = previous;
      else input.value = previous;
    } else {
      if (node.type === "combine" && p.id === "operation") {
        const row = pane.querySelector("[data-combine-blend]");
        if (row) row.style.display = value === "blend" ? "" : "none";
      }
      if (p.id === "resolutionMode") showProperties(id);
      if (node.type === "building-pad" && p.id === "target" || node.type === "water-body" && p.id === "mode") showProperties(id);
      if (node.type === "slope-mask" && p.id === "units") showProperties(id);
      if (node.type.startsWith("reroute-")) render();
      if (node.type === "terrain-composer" && ["gridSize","tileResolution"].includes(p.id)) { render(); showProperties(id); }
      if ((["remap", "curve-remap"].includes(node.type) && p.id === "mode") || (node.type === "combine" && p.id === "operation")) showProperties(id);
      if (node.type === "stylized-material" && ["style","palette"].includes(p.id)) showProperties(id);
      if (node.type === "spline") pane.splineRepaint?.();
      evaluate();
      if (
        node.type === "height-band-mask" ||
        node.type === "slope-mask" ||
        node.type === "domain-warp"
      ) {
        const domain = node.type === "domain-warp";
        const indicator = pane.querySelector(
          domain
            ? "[data-domain-warp-direction]"
            : node.type === "slope-mask"
              ? "[data-slope-mask-direction]"
              : "[data-height-band-direction]",
        );
        if (indicator) {
          const a = domain
              ? (node.parameters.inputStart ?? 0)
              : (node.parameters.low ?? (node.type === "slope-mask" ? 0.25 : 0.35)),
            b = domain
              ? (node.parameters.inputEnd ?? 1)
              : (node.parameters.high ?? (node.type === "slope-mask" ? 0.75 : 0.55));
          indicator.textContent =
            a > b ? "Inverted" : a === b ? (domain ? "Invalid range" : "Single value") : "Normal";
        }
      }
      if (node.type === "remap") {
        const indicator = pane.querySelector("[data-normalize-direction]");
        if (indicator) {
          const a = node.parameters.outputStart ?? 0,
            b = node.parameters.outputEnd ?? 1;
          indicator.textContent = a > b ? "Inverted" : a === b ? "Constant" : "Normal";
        }
      }
    }
  };
  input.addEventListener("change", commitParameter);
  if (input.type === "number" && !(node.type === "terrain-composer" && p.id === "tileResolution")) {
    input.addEventListener("input", () => {
      if (commitTimer !== null) clearTimeout(commitTimer);
      commitTimer = setTimeout(commitParameter, 300);
    });
  }
  const fieldRow = document.createElement("div");
  fieldRow.className = "property-field-row";
  if (wrap._exposeToggle) wrap.append(wrap._exposeToggle);
  fieldRow.append(input);
  wrap.append(fieldRow);
  for (const note of wrap.querySelectorAll(":scope > small")) wrap.append(note);
  if (p.type === "number" || p.type === "integer") {
    renderRangeNote(p, wrap, spec);
  }
  if (spec.slider) {
    fieldRow.classList.add("property-field-row--slider");
    renderParameterSlider(p, fieldRow, spec, input, commitParameter);
  }
  if (p.type === "number" || p.type === "integer" || p.type === "boolean" || p.type === "enum") {
    const reset = document.createElement("button");
    reset.type = "button";
    reset.textContent = "↺";
    reset.title = node.type !== "group" && ["resolution","tileResolution","worldResolution"].includes(p.id)
      ? `Reset ${p.label} to project default (within node limits)`
      : `Reset ${p.label} to default (${p.default})`;
    reset.className = "property-reset";
    reset.addEventListener("click", () => {
      if (p.type === "boolean") input.checked = !!p.default;
      else input.value = authoringParameterDefault(node.type, p, node.parameters);
      commitParameter();
      showProperties(id);
    });
    fieldRow.append(reset);
  }
  if (node.type === "combine" && p.id === "blend") {
    wrap.dataset.combineBlend = id;
    wrap.style.display = node.parameters.operation === "blend" ? "" : "none";
  }
  if (node.type === "inverse-erosion" && p.id === "threshold") {
    wrap.dataset.inverseMaskThreshold = id;
    updateInverseMaskThreshold(wrap, id);
  }
  if (node.type === "combine" && p.id === "width") wrap.style.display = node.parameters.operation === "smoothstep" ? "" : "none";
  if (node.type === "remap" && ["inputStart","inputEnd","clamp"].includes(p.id)) wrap.style.display = node.parameters.mode === "manual" ? "" : "none";
  if (node.type === "curve-remap" && p.id !== "mode") wrap.style.display = (["low","high","gamma","steps"].includes(p.id) === (node.parameters.mode !== "anchors")) ? "" : "none";
  if(wrap._linkedValue !== undefined){input.value=wrap._linkedValue;for(const control of fieldRow.querySelectorAll("input,button,select"))control.disabled=true;}
  if (node.type === "script-heightmap" && p.id === "source") renderScriptExamples(pane,node,input,commitParameter);
  pane.append(wrap);
  renderVisualHelp(node, spec, wrap);
}

function updateInverseMaskThreshold(row, id) {
  const graph = visibleGraph();
  const connected = graph.connections.some(c => c.to.node === id && c.to.input === "rivers");
  // A published group input may be supplied by a caller; leave its controls available.
  const published = editorState.activeGroupId && graph.inputs?.some(p => p.to.node === id && p.to.input === "rivers");
  row.style.display = connected || published ? "" : "none";
}

let eventsInitialized = false;
export function initializeParameterRowEvents() {
  if (eventsInitialized) return;
  document.addEventListener("hannes:graph-rendered", () => {
    const row = document.querySelector("#node-properties [data-inverse-mask-threshold]");
    if (row && row.dataset.inverseMaskThreshold === editorState.selected)
      updateInverseMaskThreshold(row, editorState.selected);
  });
  eventsInitialized = true;
}

