import { decorateContextAction } from "../../shared/menus/action-icons.js";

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
      submenu.addEventListener("toggle", refit);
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
