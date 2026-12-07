import { evaluate } from "../../evaluation/evaluate.js";
import { showProperties } from "../../graph/selection.js";
import { commitGroupEdit } from "../../groups/boundary.js";

/** Extra actions of the Height Band Mask node. */
export function renderHeightBandActions(id, pane, node) {
  const actions = document.createElement("div");
  actions.className = "property-field-row";
  const invert = document.createElement("button");
  invert.type = "button";
  invert.textContent = "⇄";
  invert.setAttribute("aria-label", "Invert height band");
  invert.title = "Swap Band start and Band end to invert the mask";
  invert.addEventListener("click", () => {
    const previousStart = node.parameters.low ?? 0.35,
      previousEnd = node.parameters.high ?? 0.55;
    const ok = commitGroupEdit(() => {
      node.parameters.low = previousEnd;
      node.parameters.high = previousStart;
    });
    if (ok === false) {
      node.parameters.low = previousStart;
      node.parameters.high = previousEnd;
    } else {
      if (node.type === "spline") pane.splineRepaint?.();
      evaluate();
    }
    showProperties(id);
  });
  const status = document.createElement("span");
  status.dataset.heightBandDirection = "";
  const start = node.parameters.low ?? 0.35,
    end = node.parameters.high ?? 0.55;
  status.textContent = start > end ? "Inverted" : start === end ? "Single height" : "Normal";
  status.title = "Current height band direction";
  actions.append(invert, status);
  pane.append(actions);
}

/** Domain controls of the Slope Mask and Domain Warp nodes. */
export function renderDomainControls(id, pane, node) {
  const domain = node.type === "domain-warp";
  const startKey = domain ? "inputStart" : "low",
    endKey = domain ? "inputEnd" : "high";
  const defaultStart = domain ? 0 : 0.25,
    defaultEnd = domain ? 1 : 0.75;
  const actions = document.createElement("div");
  actions.className = "property-field-row";
  const invert = document.createElement("button");
  invert.type = "button";
  invert.textContent = "⇄";
  invert.setAttribute("aria-label", domain ? "Reverse warp direction" : "Invert slope mask");
  invert.title = domain
    ? "Swap input endpoints to reverse displacement"
    : "Swap slope endpoints to invert the mask";
  invert.addEventListener("click", () => {
    const start = node.parameters[startKey] ?? defaultStart,
      end = node.parameters[endKey] ?? defaultEnd;
    const ok = commitGroupEdit(() => {
      node.parameters[startKey] = end;
      node.parameters[endKey] = start;
    });
    if (ok === false) {
      node.parameters[startKey] = start;
      node.parameters[endKey] = end;
    } else {
      if (node.type === "spline") pane.splineRepaint?.();
      evaluate();
    }
    showProperties(id);
  });
  const status = document.createElement("span");
  status.dataset[domain ? "domainWarpDirection" : "slopeMaskDirection"] = "";
  const start = node.parameters[startKey] ?? defaultStart,
    end = node.parameters[endKey] ?? defaultEnd;
  status.textContent =
    start > end
      ? "Inverted"
      : start === end
        ? domain
          ? "Invalid range"
          : "Single value"
        : "Normal";
  actions.append(invert, status);
  pane.append(actions);
}

/** Extra actions of the Normalize node. */
export function renderNormalizeActions(id, pane, node) {
  const actions = document.createElement("div");
  actions.className = "property-field-row";
  const invert = document.createElement("button");
  invert.type = "button";
  invert.textContent = "⇄";
  invert.setAttribute("aria-label", "Invert range");
  invert.title = "Swap Output Start and Output End to invert the heightmap";
  invert.addEventListener("click", () => {
    const previousStart = node.parameters.outputStart ?? 0;
    const previousEnd = node.parameters.outputEnd ?? 1;
    const ok = commitGroupEdit(() => {
      node.parameters.outputStart = previousEnd;
      node.parameters.outputEnd = previousStart;
    });
    if (ok === false) {
      node.parameters.outputStart = previousStart;
      node.parameters.outputEnd = previousEnd;
    } else {
      if (node.type === "spline") pane.splineRepaint?.();
      evaluate();
    }
    showProperties(id);
  });
  const status = document.createElement("span");
  status.dataset.normalizeDirection = "";
  const start = node.parameters.outputStart ?? 0,
    end = node.parameters.outputEnd ?? 1;
  status.textContent = start > end ? "Inverted" : start === end ? "Constant" : "Normal";
  status.title = "Current output range direction";
  actions.append(invert, status);
  pane.append(actions);
}
