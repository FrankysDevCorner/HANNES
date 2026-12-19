import { registerWindow, hasBlockingWindow } from '../../shared/dialogs/window-stack.js';
import { clientToLayout } from "../../../shared/ui-scale.js";
import { $, editorState, selection, stage } from "../../app/state.js";
import { nodeAt } from "../model.js";
import { select } from "../selection.js";
import { stagePoint } from "../view-transform.js";
import { nodeActionSections, workspaceActionSections } from "./actions.js";
import { renderPortChoices } from "./port-picker.js";
import { renderContextActions, positionSubmenus } from "./render-actions.js";

export function bindGraphContextMenu() {
  const menu = $("node-context-menu");
  const search = $("node-context-search");
  const actions = $("node-context-actions");
  const choices = $("node-context-categories");
  let anchor = null;
  let releaseWindow = null;
  let portPicker = null;

  function close(restore = true) {
    releaseWindow?.(restore);
    releaseWindow = null;
    menu.hidden = true;
    for (const submenu of menu.querySelectorAll(".context-submenu[open]")) submenu.open = false;
    portPicker = null;
    document.dispatchEvent(new CustomEvent("hannes:context-menu-visibility", { detail: { open: false } }));
  }

  function refit() {
    if (menu.hidden || !anchor) return;
    const { width, height } = menu.getBoundingClientRect();
    menu.style.left = `${clientToLayout(Math.max(8, Math.min(anchor.x, window.innerWidth - width - 8)))}px`;
    menu.style.top = `${clientToLayout(Math.max(8, Math.min(anchor.y, window.innerHeight - height - 8)))}px`;
    positionSubmenus(menu);
  }

  function openAt({ clientX, clientY }) {
    if (hasBlockingWindow()) return;
    if (menu.hidden) {
      // The context menu belongs to the graph, including keyboard actions.
      releaseWindow = registerWindow(menu, close, {launcher:stage, blocking:false, closeOnModal:true});
    }
    anchor = { x: clientX, y: clientY };
    menu.hidden = false;
    refit();
    document.dispatchEvent(new CustomEvent("hannes:context-menu-visibility", { detail: { open: true, menu } }));
  }

  function refreshPortChoices() {
    if (portPicker) renderPortChoices(choices, search.value, portPicker.request, portPicker.position, close);
  }

  function showActions(event, sections, nodeSelected) {
    portPicker = null;
    menu.classList.remove("port-selection-menu");
    menu.classList.toggle("node-target-menu", nodeSelected);
    actions.hidden = false;
    renderContextActions(actions, sections, { close, refit });
    openAt(event);
  }

  if (typeof ResizeObserver !== "undefined") new ResizeObserver(refit).observe(menu);
  window.addEventListener("resize", refit);
  document.addEventListener("hannes:ui-scale-changed", refit);
  menu.addEventListener("scroll", () => positionSubmenus(menu));
  search.addEventListener("input", refreshPortChoices);

  stage.addEventListener("hannes:port-select", event => {
    const { node, port, side, clientX, clientY } = event.detail;
    const point = stagePoint({ clientX, clientY });
    const { x, y, zoom } = editorState.viewport;
    portPicker = {
      request: { node, port, side },
      position: {
        x: Math.max(0, (point.x - x) / zoom + (side === "output" ? 40 : -250)),
        y: Math.max(0, (point.y - y) / zoom - 30),
      },
    };
    menu.classList.remove("node-target-menu");
    menu.classList.add("port-selection-menu");
    actions.replaceChildren();
    actions.hidden = true;
    search.value = "";
    refreshPortChoices();
    openAt({ clientX, clientY });
    search.focus();
  });

  stage.addEventListener("hannes:disconnect-menu", event => {
    const { clientX, clientY, sections } = event.detail;
    showActions({ clientX, clientY }, sections, true);
  });

  stage.addEventListener("contextmenu", event => {
    const target = event.target.closest(".graph-node");
    if (target) {
      event.preventDefault();
      event.stopPropagation();
      const node = nodeAt(target.dataset.id);
      if (!node) return;
      if (!selection.has(node.id)) select(node.id);
      showActions(event, nodeActionSections(node), true);
      return;
    }
    if (event.target.closest("button,input,select")) return;
    event.preventDefault();
    showActions(event, workspaceActionSections(stagePoint(event)), false);
  });

  document.addEventListener("pointerdown", event => {
    if (!menu.hidden && !menu.contains(event.target)) close(false);
  }, true);


  return close;
}
