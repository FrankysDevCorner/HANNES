import { readSetting } from "../../../shared/storage-migration.js";
const docks = new Map();
const BUILT_IN = "built-in";

export function initializePanelTabs(panels, { onResize = () => {} } = {}) {
  for (const [id, { title, tabBody }] of Object.entries(panels)) {
    if (tabBody) docks.set(id, createDockTabs(id, title, tabBody, onResize));
  }
}

/** Register a tab from a trusted local module after the workspace has started. */
export function registerPanelTab({ id, title, dock = "props", mount }) {
  if (typeof id !== "string" || !/^[a-z][a-z0-9._-]*$/.test(id) || id === BUILT_IN) {
    throw new Error("Panel tabs require a stable lowercase ID.");
  }
  if (typeof title !== "string" || !title.trim() || typeof mount !== "function") {
    throw new Error(`Panel tab ${id} requires a title and a mount function.`);
  }
  const host = docks.get(dock);
  if (!host) throw new Error(`Dock ${dock} is not available for panel tabs.`);
  return host.add(id, title, mount);
}

function createDockTabs(dock, title, body, onResize) {
  const key = `hannes-panel-tab-v1:${dock}`;
  let preferred = BUILT_IN;
  try { preferred = readSetting(localStorage, key) || BUILT_IN; } catch {}
  const tabs = new Map();
  const bar = document.createElement("div");
  bar.className = "workspace-tab-list";
  bar.setAttribute("role", "tablist");
  bar.setAttribute("aria-label", `${title} tabs`);

  function refresh() {
    const active = tabs.has(preferred) ? preferred : BUILT_IN;
    for (const [id, { button, content }] of tabs) {
      const selected = id === active;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
      content.hidden = !selected;
    }
    onResize();
  }

  function select(id) {
    preferred = id;
    try { localStorage.setItem(key, id); } catch {}
    refresh();
  }

  function addTab(id, label, content) {
    const button = document.createElement("button");
    button.type = "button";
    button.id = `workspace-tab-${dock}-${id}`;
    button.textContent = label;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-controls", content.id);
    button.addEventListener("click", () => select(id));
    content.setAttribute("role", "tabpanel");
    content.setAttribute("aria-labelledby", button.id);
    content.classList.add("workspace-tab-panel");
    tabs.set(id, { button, content });
    bar.append(button);
  }

  bar.addEventListener("keydown", event => {
    const entries = [...tabs.entries()];
    const from = entries.findIndex(([, tab]) => tab.button === event.target);
    if (from < 0) return;
    let next;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = entries.length - 1;
    else if (event.key === "ArrowLeft") next = (from + entries.length - 1) % entries.length;
    else if (event.key === "ArrowRight") next = (from + 1) % entries.length;
    else return;
    event.preventDefault();
    const [id, { button }] = entries[next];
    select(id);
    button.focus();
  });

  return {
    add(id, label, mount) {
      if (tabs.has(id)) throw new Error(`Panel tab ${id} is already registered in ${dock}.`);
      if (!tabs.size) {
        addTab(BUILT_IN, title, body);
        body.before(bar);
      }
      const content = document.createElement("div");
      content.id = `workspace-tab-content-${dock}-${id}`;
      content.className = "workspace-extension-panel";
      content.tabIndex = 0;
      addTab(id, label, content);
      body.parentElement.append(content);
      const { button } = tabs.get(id);
      let cleanup;

      function unregister() {
        if (tabs.get(id)?.button !== button) return;
        const restoreFocus = button === document.activeElement || content.contains(document.activeElement);
        tabs.delete(id);
        try {
          cleanup?.();
        } finally {
          button.remove();
          content.remove();
          if (tabs.size === 1) {
            bar.replaceChildren();
            bar.remove();
            tabs.clear();
            body.hidden = false;
            body.removeAttribute("role");
            body.removeAttribute("aria-labelledby");
            body.classList.remove("workspace-tab-panel");
          }
          refresh();
          if (restoreFocus) {
            const active = tabs.get(preferred) ?? tabs.get(BUILT_IN);
            (active?.button ?? body.parentElement.querySelector(".dock-handle"))?.focus();
          }
        }
      }

      try {
        refresh();
        const dispose = mount(content);
        if (typeof dispose === "function") cleanup = dispose;
      } catch (error) {
        unregister();
        throw error;
      }
      return unregister;
    },
  };
}
