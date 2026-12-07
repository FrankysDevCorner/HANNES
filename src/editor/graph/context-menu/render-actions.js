import { decorateContextAction } from "../../shared/menus/action-icons.js";

import { clientToLayout } from "../../../shared/ui-scale.js";

export function positionSubmenus(menu) {
  for (const submenu of menu.querySelectorAll(".context-submenu[open]")) {
    const panel = submenu.lastElementChild;
    const row = submenu.firstElementChild.getBoundingClientRect();
    const parent = menu.getBoundingClientRect();
    const w = window.innerWidth, h = window.innerHeight;
    panel.style.maxWidth = `${clientToLayout(w - 16)}px`;
    panel.style.maxHeight = `${clientToLayout(h - 16)}px`;
    const rect = panel.getBoundingClientRect();
    const right = w - parent.right - 8, left = parent.left - 8;
    const useLeft = right < rect.width + 4 && left > right;
    let x = useLeft ? parent.left - rect.width - 4 : parent.right + 4;
    let y = row.top;
    if (Math.max(left, right) < rect.width + 4) {
      x = row.left;
      y = h - parent.bottom > parent.top ? parent.bottom + 4 : parent.top - rect.height - 4;
    }
    panel.style.left = `${clientToLayout(Math.max(8, Math.min(x, w - rect.width - 8)))}px`;
    panel.style.top = `${clientToLayout(Math.max(8, Math.min(y, h - rect.height - 8)))}px`;
    submenu.classList.toggle("opens-left", useLeft);
  }
}

export function renderContextActions(container, sections, { close, refit }) {
  function renderAction(entry) {
    if (entry.children) {
      const submenu = document.createElement("details");
      submenu.className = "context-submenu";
      submenu.dataset.actionId = entry.id;
      const summary = document.createElement("summary");
      summary.textContent = entry.label;
      decorateContextAction(summary, entry.icon);
      const items = document.createElement("div");
      items.className = "context-submenu-items";
      items.append(...entry.children.map(renderAction));
      submenu.append(summary, items);
      submenu.addEventListener("toggle", () => {
        if (submenu.open) {
          for (const other of container.querySelectorAll(".context-submenu[open]")) {
            if (other !== submenu && !other.contains(submenu)) other.open = false;
          }
        }
        refit();
      });
      return submenu;
    }

    const button = document.createElement("button");
    button.type = "button";
    button.dataset.actionId = entry.id;
    button.textContent = entry.label;
    button.disabled = Boolean(entry.disabled);
    if (entry.danger) button.className = "node-delete-action";
    if (entry.title) button.title = entry.title;
    decorateContextAction(button, entry.icon);
    if (entry.reason) {
      const label = document.createElement("span");
      label.className = "suggestion-label";
      label.textContent = entry.label;
      const reason = document.createElement("small");
      reason.textContent = entry.reason;
      label.append(reason);
      button.replaceChildren(button.firstChild, label);
    }
    if (entry.shortcut) {
      const hint = document.createElement("span");
      hint.className = "context-shortcut";
      hint.textContent = entry.shortcut;
      button.append(hint);
    }
    button.onclick = () => {
      close();
      entry.run();
    };
    return button;
  }

  const fragment = document.createDocumentFragment();
  for (const { id, title, items } of sections) {
    if (!items.length) continue;
    if (fragment.childElementCount) {
      const divider = document.createElement("div");
      divider.className = "node-menu-divider";
      divider.setAttribute("role", "separator");
      fragment.append(divider);
    }
    if (title) {
      const heading = document.createElement("div");
      heading.className = "menu-section-title";
      heading.dataset.actionGroup = id;
      heading.textContent = title;
      fragment.append(heading);
    }
    fragment.append(...items.map(renderAction));
  }
  container.replaceChildren(fragment);
}
