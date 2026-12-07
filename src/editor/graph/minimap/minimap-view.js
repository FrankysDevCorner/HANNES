/** Graph minimap rendering. */
import { minimap, nodesLayer, positions, stage, editorState } from "../../app/state.js";
import { visibleGraph } from "../../groups/group-navigation.js";
import { minimapLayout } from "./minimap.js";

export function scheduleMinimap() {
  if (editorState.minimapPending) return;
  editorState.minimapPending = true;
  requestAnimationFrame(() => {
    editorState.minimapPending = false;
    paintMinimap();
  });
}

function paintMinimap() {
  if (minimap.hidden || !minimap.clientWidth || !minimap.clientHeight) return;
  const width = minimap.clientWidth,
    height = minimap.clientHeight,
    dpr = window.devicePixelRatio || 1;
  if (minimap.width !== Math.round(width * dpr) || minimap.height !== Math.round(height * dpr)) {
    minimap.width = Math.round(width * dpr);
    minimap.height = Math.round(height * dpr);
  }
  const ctx = minimap.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const nodes = [...nodesLayer.querySelectorAll(".graph-node")]
    .map((el) => {
      const p = positions.get(el.dataset.id);
      return (
        p && { id: el.dataset.id, x: p.x, y: p.y, width: el.offsetWidth, height: el.offsetHeight }
      );
    })
    .filter(Boolean);
  const frames = editorState.framesVisible ? (visibleGraph().frames ?? []) : [];
  const layout =
    editorState.minimapDrag ??
    minimapLayout(
      [...nodes, ...frames],
      editorState.viewport,
      { width: stage.clientWidth, height: stage.clientHeight },
      { width, height },
    );
  editorState.minimapTransform = layout;
  const { scale, ox, oy } = layout;
  const rect = (r) => [r.x * scale + ox, r.y * scale + oy, r.width * scale, r.height * scale];
  for (const f of frames) {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = f.color;
    ctx.fillRect(...rect(f));
    ctx.globalAlpha = 1;
    ctx.strokeStyle = f.color;
    ctx.strokeRect(...rect(f));
  }
  const byId = new Map(nodes.map((n) => [n.id, n]));
  ctx.strokeStyle = "#52677c";
  ctx.lineWidth = 1;
  for (const edge of visibleGraph().connections) {
    const a = byId.get(edge.from.node),
      b = byId.get(edge.to.node);
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo((a.x + a.width) * scale + ox, (a.y + a.height / 2) * scale + oy);
    ctx.lineTo(b.x * scale + ox, (b.y + b.height / 2) * scale + oy);
    ctx.stroke();
  }
  for (const n of nodes) {
    ctx.fillStyle = "#7895aa";
    ctx.fillRect(...rect(n));
  }
  const view = {
    x: -editorState.viewport.x / editorState.viewport.zoom,
    y: -editorState.viewport.y / editorState.viewport.zoom,
    width: stage.clientWidth / editorState.viewport.zoom,
    height: stage.clientHeight / editorState.viewport.zoom,
  };
  ctx.fillStyle = "#8bd5ee18";
  ctx.fillRect(...rect(view));
  ctx.strokeStyle = "#8bd5ee";
  ctx.strokeRect(...rect(view));
}
