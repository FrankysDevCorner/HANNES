import { clientToLayout, localPoint } from "../../../shared/ui-scale.js";
/** Zoom, pan, minimap and frame toggles. */
import { renderFrames } from "../../graph/frames-view.js";
import { scheduleMinimap } from "../../graph/minimap/minimap-view.js";
import { minimapNavigate } from "../../graph/minimap/minimap.js";
import { showProperties } from "../../graph/selection.js";
import {
  applyViewport,
  autoArrangeGraph,
  fitGraph,
  stagePoint,
} from "../../graph/view-transform.js";
import { zoomAround } from "../../graph/viewport.js";
import { drawWires } from "../../graph/wires.js";
import { updateGroupButton } from "../../groups/group-navigation.js";
import { $, minimap, nodesLayer, positions, selection, stage, editorState } from "../state.js";

export function bindViewportControls() {
  stage.tabIndex = -1;
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.button !== 1) return;
    if (event.target.closest('input,textarea,select,button,[contenteditable],a')) return;
    stage.focus({preventScroll:true});
  }, true);
  document.addEventListener('hannes:reset-workspace', () => {
    for (const id of ['toggle-frames','toggle-minimap']) {
      $(id).checked = true;
      $(id).dispatchEvent(new Event('change', {bubbles:true}));
    }
  });
  window.addEventListener("resize", drawWires);
  document.addEventListener("hannes:ui-scale-changed", () => requestAnimationFrame(() => drawWires()));
  $("toggle-frames").onchange = (e) => {
    editorState.framesVisible = e.target.checked;
    if (!editorState.framesVisible && editorState.selectedFrame) showProperties(null);
    renderFrames();
  };

  $("toggle-minimap").onchange = (e) => {
    minimap.hidden = !e.target.checked;
    scheduleMinimap();
  };
  // Workspace toggles use the same underlying controls as before.
  const bindWorkspaceToggle = (buttonId, checkboxId, label) => {
    const button = $(buttonId), checkbox = $(checkboxId);
    if (!button || !checkbox) return;
    const sync = () => {
      button.setAttribute('aria-pressed', String(checkbox.checked));
      button.querySelector('.workspace-action-label').textContent = label;
    };
    button.addEventListener('click', () => {
      checkbox.checked = !checkbox.checked;
      checkbox.dispatchEvent(new Event('change', { bubbles: true }));
    });
    checkbox.addEventListener('change', sync);
    sync();
  };
  bindWorkspaceToggle('workspace-frames', 'toggle-frames', 'Frames / Notes');
  bindWorkspaceToggle('workspace-minimap', 'toggle-minimap', 'Minimap');
  const navigateMinimap = (e) => {
    editorState.viewport = minimapNavigate(
      editorState.minimapDrag,
      localPoint(minimap, e.clientX, e.clientY),
      editorState.viewport,
      { width: stage.clientWidth, height: stage.clientHeight },
    );
    applyViewport();
  };
  minimap.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !editorState.minimapTransform) return;
    e.preventDefault();
    e.stopPropagation();
    editorState.minimapDrag = editorState.minimapTransform;
    minimap.setPointerCapture(e.pointerId);
    navigateMinimap(e);
  });
  minimap.addEventListener("pointermove", (e) => {
    if (editorState.minimapDrag && minimap.hasPointerCapture(e.pointerId)) navigateMinimap(e);
  });
  minimap.addEventListener("lostpointercapture", () => {
    editorState.minimapDrag = null;
    scheduleMinimap();
  });
  minimap.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  minimap.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      e.stopPropagation();
    },
    { passive: false },
  );
  new ResizeObserver(() => { scheduleMinimap(); if (stage.clientWidth && stage.clientHeight) drawWires(); }).observe(stage);
  $("fit-graph").onclick = fitGraph;
  $("auto-arrange").onclick = autoArrangeGraph;
  $("zoom-in").onclick = () => {
    editorState.viewport = zoomAround(editorState.viewport, editorState.viewport.zoom * 1.2, {
      x: stage.clientWidth / 2,
      y: stage.clientHeight / 2,
    });
    applyViewport();
  };
  $("zoom-out").onclick = () => {
    editorState.viewport = zoomAround(editorState.viewport, editorState.viewport.zoom / 1.2, {
      x: stage.clientWidth / 2,
      y: stage.clientHeight / 2,
    });
    applyViewport();
  };
  stage.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      editorState.viewport = zoomAround(
        editorState.viewport,
        editorState.viewport.zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1),
        stagePoint(event),
      );
      applyViewport();
    },
    { passive: false },
  );
  // Blank canvas: marquee select. Middle mouse or Space + drag: pan the graph.
  // Ignore pointer events from nodes and controls; they retain their own handlers.
  let spaceHeld = false;
  document.addEventListener("keydown", (event) => {
    if (
      event.code !== "Space" ||
      event.repeat ||
      event.target.closest?.("input,textarea,select,[contenteditable=true],#hannes-academy")
    )
      return;
    spaceHeld = true;
    if (document.activeElement === document.body) event.preventDefault();
    stage.classList.add("pan-ready");
  });
  document.addEventListener("keyup", (event) => {
    if (event.code !== "Space") return;
    spaceHeld = false;
    stage.classList.remove("pan-ready");
  });
  window.addEventListener("blur", () => {
    spaceHeld = false;
    stage.classList.remove("pan-ready");
  });
  stage.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 && event.button !== 1) return;
    if (
      event.target.closest(
        ".graph-node,.wire-hit,.editor-frame-head,.editor-frame-grip,.editor-sticky-note,button,input,select,textarea",
      )
    )
      return;
    const panning = event.button === 1 || spaceHeld;
    if (!panning && event.button !== 0) return;
    event.preventDefault();
    const sx = event.clientX,
      sy = event.clientY,
      ox = editorState.viewport.x,
      oy = editorState.viewport.y;
    if (panning) {
      stage.classList.add("panning");
      const move = (e) => {
        editorState.viewport.x = ox + clientToLayout(e.clientX - sx);
        editorState.viewport.y = oy + clientToLayout(e.clientY - sy);
        applyViewport();
      };
      const up = () => {
        stage.classList.remove("panning");
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
      return;
    }
    const origin = stagePoint(event);
    const frame = document.createElement("div");
    frame.className = "graph-selection-frame";
    stage.append(frame);
    const original =
      event.ctrlKey || event.metaKey || event.shiftKey ? new Set(selection) : new Set();
    let moved = false;
    const move = (e) => {
      const current = stagePoint(e);
      const x1 = Math.min(origin.x, current.x),
        x2 = Math.max(origin.x, current.x);
      const y1 = Math.min(origin.y, current.y),
        y2 = Math.max(origin.y, current.y);
      if (Math.abs(e.clientX - sx) > 3 || Math.abs(e.clientY - sy) > 3) moved = true;
      frame.style.left = x1 + "px";
      frame.style.top = y1 + "px";
      frame.style.width = x2 - x1 + "px";
      frame.style.height = y2 - y1 + "px";
      if (!moved) return;
      selection.clear();
      for (const id of original) selection.add(id);
      for (const element of nodesLayer.querySelectorAll(".graph-node")) {
        const pos = positions.get(element.dataset.id);
        if (!pos) continue;
        const nx1 = pos.x * editorState.viewport.zoom + editorState.viewport.x,
          ny1 = pos.y * editorState.viewport.zoom + editorState.viewport.y;
        const nx2 = nx1 + element.offsetWidth * editorState.viewport.zoom,
          ny2 = ny1 + element.offsetHeight * editorState.viewport.zoom;
        if (nx1 <= x2 && nx2 >= x1 && ny1 <= y2 && ny2 >= y1) selection.add(element.dataset.id);
      }
      editorState.selected = [...selection].at(-1) ?? null;
      for (const element of nodesLayer.children)
        element.classList.toggle("selected", selection.has(element.dataset.id));
      updateGroupButton();
    };
    const up = () => {
      frame.remove();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (!moved && !(event.ctrlKey || event.metaKey || event.shiftKey)) {
        selection.clear();
        editorState.selected = null;
        for (const element of nodesLayer.children) element.classList.remove("selected");
        updateGroupButton();
      }
      showProperties(editorState.selected);
      document.dispatchEvent(new CustomEvent('hannes:node-selection-changed', { detail: { id: editorState.selected } }));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  });
  stage.addEventListener("auxclick", (event) => {
    if (event.button === 1) event.preventDefault();
  });
}
