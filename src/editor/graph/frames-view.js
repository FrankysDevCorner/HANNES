import { uiScale } from "../../shared/ui-scale.js";
/** Frames and sticky notes on the graph canvas. */
import { notify3DSculptAvailability } from "../app/sculpt-3d.js";
import { $, framesLayer, nodesLayer, positions, selection, editorState } from "../app/state.js";
import { updateGroupButton, visibleGraph } from "../groups/group-navigation.js";
import { captureHistory, commitHistory } from "../project/history-controller.js";
import { FRAME_COLORS, createStickyNote, frameBounds, frameContains } from "./frames.js";
import { scheduleMinimap } from "./minimap/minimap-view.js";
import { nodeRects } from "./node-rects.js";
import { showProperties } from "./selection.js";
import { drawWires } from "./wires.js";

export function createFrame(point = { x: 0, y: 0 }) {
  const box = frameBounds(nodeRects().filter((r) => selection.has(r.id))) ?? {
    ...point,
    width: 320,
    height: 220,
  };
  const before = captureHistory();
  (visibleGraph().frames ??= []).push({
    ...box,
    title: "Frame",
    description: "",
    color: FRAME_COLORS[0],
  });
  editorState.framesVisible = true;
  $("toggle-frames").checked = true;
  selectFrame(visibleGraph().frames.at(-1));
  commitHistory(before);
}

export function createNote(point) {
  const before = captureHistory();
  const note = createStickyNote(point);
  (visibleGraph().frames ??= []).push(note);
  editorState.framesVisible = true;
  $("toggle-frames").checked = true;
  selectFrame(note);
  commitHistory(before);
}

function selectFrame(frame, redraw = true) {
  editorState.selectedFrame = frame;
  editorState.selected = null;
  selection.clear();
  for (const el of nodesLayer.children) el.classList.remove("selected");
  updateGroupButton();
  notify3DSculptAvailability();
  document.dispatchEvent(new CustomEvent('terraforge:node-selection-changed', { detail: { id: editorState.selected } }));
  if (redraw) renderFrames();
  else for (const el of framesLayer.children) el.classList.remove("selected-frame");
  const pane = $("node-properties");
  pane.replaceChildren();
  const heading = document.createElement("h3");
  heading.textContent = frame.kind === "note" ? "Sticky Note" : "Frame";
  pane.append(heading);
  for (const [key, label, type, max] of [
    ["title", "Title", "text", 120],
    ["description", "Description", "textarea", 1000],
    ["color", "Color", "color", 0],
  ]) {
    const wrap = document.createElement("label");
    wrap.className = "property";
    wrap.textContent = label;
    const input = document.createElement(type === "textarea" ? "textarea" : "input");
    if (type !== "textarea") input.type = type;
    if (max) input.maxLength = max;
    input.value = frame[key];
    let before = null;
    input.addEventListener("input", () => {
      before ??= captureHistory();
      frame[key] = input.value;
      renderFrames();
    });
    const finish = () => {
      if (before) {
        if (key === "title" && !frame.title.trim()) {
          frame.title = frame.kind === "note" ? "Sticky Note" : "Frame";
          input.value = frame.title;
          renderFrames();
        }
        commitHistory(before);
        before = null;
      }
    };
    input.addEventListener("change", finish);
    input.addEventListener("blur", finish);
    wrap.append(input);
    pane.append(wrap);
  }
}

import { updateQuickStart } from "./quick-start.js";

export function renderFrames() {
  updateQuickStart();
  scheduleMinimap();
  if (
    editorState.selectedFrame &&
    !(visibleGraph().frames ?? []).includes(editorState.selectedFrame)
  )
    editorState.selectedFrame = null;
  framesLayer.replaceChildren();
  framesLayer.hidden = !editorState.framesVisible;
  if (!editorState.framesVisible) return;
  for (const frame of visibleGraph().frames ?? []) {
    const el = document.createElement("section");
    el.className =
      "editor-frame" +
      (frame.kind === "note" ? " editor-sticky-note" : "") +
      (editorState.selectedFrame === frame ? " selected-frame" : "");
    el.style.setProperty("--frame-color", frame.color);
    const update = () =>
      Object.assign(el.style, {
        left: frame.x + "px",
        top: frame.y + "px",
        width: frame.width + "px",
        height: frame.height + "px",
      });
    update();
    const head = document.createElement("div");
    head.className = "editor-frame-head";
    const title = document.createElement("span");
    title.textContent = frame.title;
    head.append(title);
    const button = (label, tip, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.title = tip;
      b.onclick = fn;
      head.append(b);
    };
    button("×", frame.kind === "note" ? "Delete note" : "Delete frame (keep nodes)", () => {
      const before = captureHistory();
      const list = visibleGraph().frames;
      list.splice(list.indexOf(frame), 1);
      if (editorState.selectedFrame === frame) {
        editorState.selectedFrame = null;
        showProperties(null);
      }
      renderFrames();
      commitHistory(before);
    });
    const desc = document.createElement("div");
    desc.className = "editor-frame-description";
    desc.textContent = frame.description;
    const grip = document.createElement("div");
    grip.className = "editor-frame-grip";
    grip.title = frame.kind === "note" ? "Resize note" : "Resize frame";
    function drag(e, resize) {
      if (e.button !== 0 || e.target.closest("button")) return;
      e.preventDefault();
      e.stopPropagation();
      if (editorState.selectedFrame !== frame) {
        selectFrame(frame, false);
        el.classList.add("selected-frame");
      }
      const before = captureHistory(),
        start = { ...frame },
        sx = e.clientX,
        sy = e.clientY;
      const targets =
        resize || frame.kind === "note" ? [] : nodeRects().filter((r) => frameContains(frame, r));
      let moved = false;
      const move = (ev) => {
        const dx = (ev.clientX - sx) / (editorState.viewport.zoom * uiScale()),
          dy = (ev.clientY - sy) / (editorState.viewport.zoom * uiScale());
        if (!moved && Math.hypot(dx, dy) < 2) return;
        moved = true;
        if (resize) {
          frame.width = Math.max(180, start.width + dx);
          frame.height = Math.max(100, start.height + dy);
        } else {
          frame.x = start.x + dx;
          frame.y = start.y + dy;
          for (const r of targets) {
            const p = positions.get(r.id);
            p.x = r.x + dx;
            p.y = r.y + dy;
            r.el.style.left = p.x + "px";
            r.el.style.top = p.y + "px";
          }
          drawWires();
        }
        update();
        scheduleMinimap();
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        if (moved) commitHistory(before);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    }
    if (frame.kind === "note") desc.onclick = () => selectFrame(frame);
    head.onpointerdown = (e) => drag(e, false);
    grip.onpointerdown = (e) => drag(e, true);
    el.append(head, desc, grip);
    framesLayer.append(el);
  }
}
