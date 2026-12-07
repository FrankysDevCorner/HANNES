import { evaluate } from "../../evaluation/evaluate.js";
import { showProperties } from "../../graph/selection.js";
import { commitGroupEdit } from "../../groups/boundary.js";
import { CURVE_KEYS, CURVE_PRESETS, curveValues, sampleCurve } from "./curve-editor.js";

/** Curve editor of the Curve Remap node. */
export function renderCurveRemapEditor(id, pane, node) {
  const section = document.createElement("section");
  section.className = "curve-editor";
  const heading = document.createElement("h4");
  heading.textContent = "Curve editor";
  section.append(heading);
  const note = document.createElement("p");
  note.className = "hint";
  note.textContent = "Drag the five points vertically. The curve is active in Anchors mode.";
  section.append(note);
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 280 180");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Editable height mapping curve");
  svg.setAttribute("class", "property-editor-surface");
  const add = (tag, attrs) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    svg.append(el);
    return el;
  };
  for (let i = 0; i <= 4; i++) {
    const z = 12 + i * 64;
    add("line", { x1: z, y1: 12, x2: z, y2: 168, stroke: "#354450", "stroke-width": 1 });
    const y = 168 - i * 39;
    add("line", { x1: 12, y1: y, x2: 268, y2: y, stroke: "#354450", "stroke-width": 1 });
  }
  add("line", {
    x1: 12,
    y1: 168,
    x2: 268,
    y2: 12,
    stroke: "#71808c",
    "stroke-dasharray": "4 5",
    "stroke-opacity": 0.6,
  });
  const path = add("path", {
    fill: "none",
    stroke: "#8dc7a3",
    "stroke-width": 2.5,
    "stroke-linejoin": "round",
  });
  const points = CURVE_KEYS.map((key, i) =>
    add("circle", {
      cx: 12 + i * 64,
      cy: 90,
      r: 6,
      fill: "#8dc7a3",
      stroke: "#12252a",
      "stroke-width": 2,
      "data-curve-index": i,
      style: "cursor:ns-resize",
    }),
  );
  let values = curveValues(node.parameters);
  const lo = Math.min(0,...values), hi = Math.max(1,...values);
  const toY = v => 168 - 156 * (v-lo)/(hi-lo);
  const paint = () => {
    path.setAttribute(
      "d",
      Array.from(
        { length: 129 },
        (_, i) =>
          `${i ? "L" : "M"}${12 + i * 2} ${toY(sampleCurve(values, i / 128, node.parameters.smooth ?? true))}`,
      ).join(" "),
    );
    points.forEach((point, i) => point.setAttribute("cy", String(toY(values[i]))));
  };
  paint();
  section.append(svg);
  const buttons = document.createElement("div");
  buttons.className = "curve-presets";
  const commitValues = (next) => {
    const previous = Object.fromEntries(CURVE_KEYS.map((key, i) => [key, node.parameters[key]]));
    const previousMode = node.parameters.mode;
    const ok = commitGroupEdit(() => {
      CURVE_KEYS.forEach((key, i) => {
        node.parameters[key] = next[i];
      });
      node.parameters.mode = "anchors";
    });
    if (ok === false) {
      CURVE_KEYS.forEach((key) => {
        if (previous[key] === undefined) delete node.parameters[key];
        else node.parameters[key] = previous[key];
      });
      if (previousMode === undefined) delete node.parameters.mode;
      else node.parameters.mode = previousMode;
    } else {
      if (node.type === "spline") pane.splineRepaint?.();
      evaluate();
    }
    showProperties(id);
  };
  for (const [name, preset] of Object.entries(CURVE_PRESETS)) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.title = `Apply ${name} curve preset`;
    button.addEventListener("click", () => commitValues([...preset]));
    buttons.append(button);
  }
  section.append(buttons);
  let dragging = -1;
  svg.addEventListener("pointerdown", (event) => {
    const index = Number(event.target.getAttribute("data-curve-index"));
    if (!event.target.hasAttribute("data-curve-index") || !Number.isInteger(index)) return;
    dragging = index;
    svg.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  svg.addEventListener("pointermove", (event) => {
    if (dragging < 0) return;
    const bounds = svg.getBoundingClientRect();
    const y = ((event.clientY - bounds.top) * 180) / bounds.height;
    values[dragging] = Math.round((lo + (hi-lo)*Math.max(0, Math.min(1, (168 - y) / 156))) * 100) / 100;
    paint();
  });
  const finish = () => {
    if (dragging < 0) return;
    dragging = -1;
    commitValues(values);
  };
  svg.addEventListener("pointerup", finish);
  svg.addEventListener("pointercancel", () => {
    dragging = -1;
    values = curveValues(node.parameters);
    paint();
  });
  pane.append(section);
}
