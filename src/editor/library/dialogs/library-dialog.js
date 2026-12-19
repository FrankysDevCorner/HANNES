import { registerWindow } from '../../shared/dialogs/window-stack.js';
import { fitGraph } from "../../graph/view-transform.js";
import { openTemplateDialog } from "./custom-node-dialog.js";
import { libraryConfirm } from "../../shared/dialogs/form-dialog.js";
import { referencesAsset } from "../../assets/asset-resolver.js";
import { renderAssets } from "../../assets/asset-ui.js";
import { scriptExamples } from "../../properties/script/script-examples.js";
import { defaultParameters } from "../../graph/model.js";
import { commitGroupEdit } from "../../groups/boundary.js";
import { scriptPresetParameters, filterScripts, readScripts, storeScript, deleteScript, exportScript, importScript } from "../script-library.js";
import { starterTemplates, templateNodeTypes, materializeTemplateResolution } from "../starter-templates.js";
import { templateTerminal, remapTemplateWorld } from "../template-terminal.js";
/** Library and template dialogs; inserting library entries into the graph. */
import { expandGroups } from "../../../engine/groups/groups.js";
import { $, defs, groupLayouts, positions, stage, editorState } from "../../app/state.js";
import { evaluate } from "../../evaluation/evaluate.js";
import { downloadJSON } from "../../export/shared/download.js";
import { createExportManifest } from "../../export/shared/export-manifest.js";
import { nodeAt, setMessage, uid } from "../../graph/model.js";
import { sortLibraryEntries } from "../../graph/node-sorting.js";
import { render } from "../../graph/node-view.js";
import { select } from "../../graph/selection.js";
import { validateGroupEditGraph } from "../../groups/boundary.js";
import { visibleGraph } from "../../groups/group-navigation.js";
import { captureHistory, commitHistory } from "../../project/history-controller.js";
import { allTemplates, persistLibrary, persistTemplates } from "../library-store.js";
import { addLibraryInstance, duplicateLibraryEntry, customNodeCategory, customNodeVisible } from "../library.js";

export function insertLibraryEntry(entry, mode = "group", { singleRow = false } = {}) {
  const before = captureHistory();
  try {
    if (starterTemplates.includes(entry)) entry = materializeTemplateResolution(entry);
    const parent = visibleGraph();
    const wasEmpty = parent.nodes.length === 0;
    const id = uid();
    const x = Math.max(
      0,
      (stage.clientWidth / 2 - editorState.viewport.x) / editorState.viewport.zoom - 115,
    );
    const y = Math.max(
      0,
      (stage.clientHeight / 2 - editorState.viewport.y) / editorState.viewport.zoom - 50,
    );
    const installed = addLibraryInstance(parent, editorState.groups, entry, id, { x, y });
    const nextGroups = installed.groups;
    let nodes = [installed.node],
      connections = [],
      annotations = [],
      insertLayout = null;
    const root = nextGroups.find((g) => g.id === installed.node.groupId);
    let source = binding => ({ node: installed.node.id, output: binding.id });
    if (mode === "nodes") {
      const ids = new Map(root.nodes.map((n) => [n.id, uid()]));
      insertLayout = root.editorLayout ?? null;
      annotations = (root.frames ?? []).map((f) => ({ ...f, x: f.x + x, y: f.y + y }));
      nodes = root.nodes.map((n) => remapTemplateWorld({ ...structuredClone(n), id: ids.get(n.id) }, ids));
      source = binding => ({ ...binding.from, node: ids.get(binding.from.node) });
      connections = root.connections.map((c) => ({
        from: { ...c.from, node: ids.get(c.from.node) },
        to: { ...c.to, node: ids.get(c.to.node) },
      }));
      // The unwrapped template group itself is no longer needed; nested groups remain.
      nextGroups.splice(nextGroups.indexOf(root), 1);
    }
    const terminal = !editorState.activeGroupId ? templateTerminal(entry, root, uid(), source) : null;
    if (terminal) {
      nodes.push(...terminal.stages, terminal.node);
      connections.push(...terminal.connections);
    }
    const candidate = {
      nodes: [...parent.nodes, ...nodes],
      connections: [...parent.connections, ...connections],
    };
    if (editorState.activeGroupId) {
      const proposed = structuredClone(nextGroups);
      const current = proposed.find((g) => g.id === editorState.activeGroupId);
      current.nodes = candidate.nodes;
      current.connections = candidate.connections;
      validateGroupEditGraph(expandGroups(editorState.graph, proposed));
    } else expandGroups(candidate, nextGroups);
    editorState.groups = nextGroups;
    parent.nodes.push(...nodes);
    parent.connections.push(...connections);
    if (annotations.length) (parent.frames ??= []).push(...annotations);
    const rootDef = entry.groups.find((g) => g.id === entry.rootGroupId);
    nodes.forEach((n, i) => {
      const p = singleRow ? { x: i * 305, y: 0 } : insertLayout?.[rootDef.nodes[i]?.id];
      const terminalPosition = terminal && n.id === terminal.node.id
        ? (mode === "nodes" && insertLayout && entry.templateTerminal?.layout
            ? entry.templateTerminal.layout
            : entry.showcase
              ? { x: mode === "nodes" && insertLayout ? Math.max(0, ...Object.values(insertLayout).map(p => p.x)) + 320 : 320, y: 0 }
              : null)
        : null;
      positions.set(
        n.id,
        (p || terminalPosition) ? { x: x + (p || terminalPosition).x, y: y + (p || terminalPosition).y } : { x: x + (i % 3) * 270, y: y + Math.floor(i / 3) * 180 },
      );
    });
    for (const g of installed.groups ?? []) {
      if (g.editorLayout && !groupLayouts.has(g.id))
        groupLayouts.set(g.id, new Map(Object.entries(g.editorLayout)));
    }
    if (terminal) editorState.selectedMainOutputId = terminal.node.id;
    render();
    const focus = wasEmpty && mode === "nodes" && entry.focusType
      ? nodes.find(n=>n.type===entry.focusType)
      : null;
    select(focus?.id ?? nodes[0]?.id ?? null);
    if (focus && !editorState.activeGroupId) {
      fitGraph();
      // The canvas uses its own viewport transform, not DOM scroll offsets.
      // Browser focus/scroll anchoring can leave an offset after insertion.
      stage.scrollLeft = 0;
      stage.scrollTop = 0;
    }
    evaluate();
    commitHistory(before);
    setMessage(
      `Inserted ${entry.name} as ${mode === "nodes" ? "individual nodes" : "a nodegroup"}.`,
    );
    return mode === "group" ? installed.node.groupId : null;
  } catch (error) {
    setMessage(`Insert failed: ${error.message}`, true);
    return null;
  }
}

let assetTarget = null;
export function openAssetLibrary(commit) {
  openMaterialAssets({ commit, initialKind: 'texture', includePbr: false, includePresets: false });
}
export function openMaterialAssets({ commit = null, initialKind = '', includePbr = true, includePresets = true, includeBiomeSetups = false, onlyKind = '' } = {}) {
  assetTarget = { commit, initialKind, includePbr, includePresets, includeBiomeSetups, onlyKind };
  editorState.libraryTab = 'assets';
  $("hannes-library-search").value = '';
  openLibrary();
}
let scriptTarget = null;
export function openScriptLibrary(node, input, commit, onLoaded = null) {
  assetTarget = null;
  scriptTarget = { node, input, commit, onLoaded, groupId: editorState.activeGroupId };
  editorState.libraryTab = "scripts";
  $("hannes-library-search").value = "";
  $("hannes-library-script-category").value = "";
  openLibrary();
}
export function saveScript(node, source, {name, description = ''}) {
  const title = String(name ?? '').trim();
  if (!title || title.length > 80) throw Error('Enter a script name (1–80 characters).');
  if (readScripts(localStorage).some(entry => entry.title.trim().toLowerCase() === title.toLowerCase()))
    throw Error('Name already exists. Choose a different name.');
  const canvas = stage.querySelector(`[data-id="${CSS.escape(node.id)}"] .node-preview:not(.preview-error) canvas`);
  const thumbnail = canvas?.toDataURL("image/png");
  storeScript(localStorage, { ...(thumbnail ? { thumbnail } : {}), id: crypto.randomUUID(), title, description, category: "My Scripts", source, parameters: { ...structuredClone(node.parameters), source } });
  const message = `Saved “${title}” to Scripts.`;
  setMessage(message);
  return message;
}
function insertScript(entry) {
  const id = uid(), node = { id, type: "script-heightmap", title: entry.title, parameters: scriptPresetParameters(entry, defaultParameters("script-heightmap")) };
  const graph = visibleGraph();
  if (commitGroupEdit(() => {
    graph.nodes.push(node);
    positions.set(id, { x: Math.max(0, (stage.clientWidth / 2 - editorState.viewport.x) / editorState.viewport.zoom - 115), y: Math.max(0, (stage.clientHeight / 2 - editorState.viewport.y) / editorState.viewport.zoom - 50) });
  }) === false) {
    positions.delete(id);
    return false;
  }
  render();
  select(id);
  evaluate();
  return true;
}
function renderScripts(pane) {
  const tools = $("hannes-library-script-tools");
  let saved = [];
  try {
    saved = readScripts(localStorage);
  } catch (error) {
    setMessage(`Script storage unavailable: ${error.message}`, true);
  }
  const entries = [...scriptExamples, ...saved];
  const importButton = document.createElement("button");
  importButton.type = "button";
  importButton.textContent = "Import Script JSON";
  const file = document.createElement("input");
  file.type = "file";
  file.accept = ".json,application/json";
  file.hidden = true;
  importButton.onclick = () => file.click();
  file.onchange = async () => {
    try {
      const selected = file.files[0];
      if (!selected) return;
      if (selected.size > 524288) throw Error("Script file too large");
      const entry = importScript(JSON.parse(await selected.text()), crypto.randomUUID());
      if (!await libraryConfirm("Import Script", "Scripts can execute code when inserted or evaluated. Only use scripts you trust.", "Import trusted script")) return;
      storeScript(localStorage, entry);
      renderLibrary();
    } catch (error) {
      setMessage(`Script import failed: ${error.message}`, true);
    } finally {
      file.value = "";
    }
  };
  tools.append(importButton, file);
  const filter = $("hannes-library-script-category"), previous = filter.value;
  filter.replaceChildren(new Option("All categories", ""), ...Array.from(new Set([...scriptExamples.map(e => e.category), "My Scripts"]), c => new Option(c, c)));
  filter.value = previous;
  const target = scriptTarget;
  const hint = $("hannes-library-script-hint");
  hint.textContent = target ? "Load source into the existing node, or insert a new Script Node. Saved configurations are restored only when inserting a new node." : "Insert a ready-to-edit Script Node. Input-processing scripts need connected terrain. Built-in thumbnails use a sample terrain where needed.";
  const matches = filterScripts(entries, $("hannes-library-search").value, filter.value);
  for (const entry of matches) {
    const item = document.createElement("div");
    item.className = "library-entry";
    const label = document.createElement("div"), title = document.createElement("strong"), desc = document.createElement("small");
    title.textContent = entry.title;
    desc.textContent = `${entry.category} · ${entry.description}${entry.thumbnail ? " · Saved preview snapshot" : ""}`;
    if (entry.category !== "My Scripts" || entry.thumbnail) {
      const img = document.createElement("img");
      img.className = "template-thumbnail";
      img.src = entry.thumbnail || `./assets/script-thumbnails/${entry.id}.png`;
      img.alt = `${entry.title} heightmap`;
      img.width = 96;
      img.height = 96;
      img.loading = "lazy";
      label.append(img);
    }
    label.append(title, document.createElement("br"), desc);
    const actions = document.createElement("div");
    actions.className = "library-actions";
    const button = (name, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = name;
      b.onclick = fn;
      actions.append(b);
    };
    if (target) button("Load source", async () => {
      if (!target.input.isConnected || target.groupId !== editorState.activeGroupId || nodeAt(target.node.id) !== target.node) {
        setMessage("Script target changed. Reopen the Script Editor and choose Load.", true);
        return;
      }
      if (target.node.parameters.scriptOutputs?.length || entry.parameters?.scriptOutputs?.length) {
        setMessage("Multi-output scripts must be inserted as a new node.", true);
        return;
      }
      if (!await libraryConfirm("Replace script source", "Existing ports and controls stay unchanged.", "Replace source")) return;
      if (!target.input.isConnected || scriptTarget !== target) return;
      target.input.value = entry.source;
      target.commit();
      target.onLoaded?.(entry);
      closeLibrary();
    });
    button("Insert node", () => {
      if (insertScript(entry)) closeLibrary();
    });
    button("Export JSON", () => downloadJSON(exportScript(entry, defaultParameters("script-heightmap")), `${entry.title.replace(/[^a-zA-Z0-9_-]+/g, "-")}.script.json`));
    if (entry.category === "My Scripts") button("Delete", async () => {
      if (await libraryConfirm("Delete script", `Delete ${entry.title} from the library? Existing nodes are unaffected.`, "Delete")) {
        try {
          deleteScript(localStorage, entry.id);
          renderLibrary();
        } catch (error) {
          setMessage(error.message, true);
        }
      }
    });
    item.append(label, actions);
    pane.append(item);
  }
  if (!matches.length) {
    const empty = document.createElement("p");
    empty.textContent = "No matching scripts.";
    pane.append(empty);
  }
}
let releaseLibraryWindow = null;
export function openLibrary() {
  const modal = $("hannes-library-modal");
  if (modal.hidden) releaseLibraryWindow = registerWindow(modal, closeLibrary);
  modal.hidden = false;
  renderLibrary();
  $("hannes-library-search").focus();
}

export function closeLibrary() {
  scriptTarget = null;
  assetTarget = null;
  $("hannes-library-modal").style.zIndex = "";
  releaseLibraryWindow?.();
  releaseLibraryWindow = null;
  $("hannes-library-modal").hidden = true;
  $("toggle-node-palette").setAttribute("aria-expanded", "false");
}

function libraryItem(entry, { savedIndex = null } = {}) {
  const item = document.createElement("div");
  item.className = "library-entry";
  const label = document.createElement("div");
  const heading = document.createElement("strong");
  heading.textContent = entry.name;
  const desc = document.createElement("small");
  desc.textContent = entry.description || "Editable nodegroup";
  if (editorState.libraryTab === "templates" && starterTemplates.includes(entry)) {
    const image = document.createElement("img");
    image.className = "template-thumbnail";
    image.src = `./assets/template-thumbnails/${entry.rootGroupId}.png`;
    image.alt = `${entry.name} ${entry.category === "Game Worlds" ? "terrain preview" : "height relief"}`;
    image.loading = "lazy";
    image.width = 96;
    image.height = 96;
    image.addEventListener("error", () => image.remove(), { once: true });
    label.append(image);
  }
  label.append(heading);
  if (editorState.libraryTab === "templates" && entry.learningLevel) {
    const level = document.createElement("span");
    level.className = `template-level template-level-${entry.learningLevel.toLowerCase()}`;
    level.textContent = entry.learningLevel;
    label.append(" ", level);
  }
  if (entry.category || editorState.libraryTab === "custom") {
    const category = document.createElement("span");
    category.className = "template-category";
    category.textContent = editorState.libraryTab === "custom" ? customNodeCategory(entry) : entry.category;
    label.append(" ", category);
  }
  if (editorState.libraryTab === "custom" && !customNodeVisible(entry)) {
    const hidden = document.createElement("span");
    hidden.className = "template-category";
    hidden.textContent = "Hidden";
    label.append(" ", hidden);
  }
  label.append(document.createElement("br"), desc);
  if (editorState.libraryTab === "templates" && entry.showcase) {
    const feature = document.createElement("small");
    feature.className = "template-featured-nodes";
    feature.textContent = `Nodes: ${templateNodeTypes(entry).map(type => defs.get(type)?.label ?? type).join(" · ")}`;
    label.append(document.createElement("br"), feature);
  }
  const actions = document.createElement("div");
  actions.className = "library-actions";
  const preferred =
    entry.defaultInsertionMode ??
    (entry.groups.find((g) => g.id === entry.rootGroupId)?.nodes.length === 1 ? "nodes" : "group");
  const add = (text, mode) => {
    const button = document.createElement("button");
    button.textContent = text;
    button.onclick = () => {
      const guided = mode === "nodes" && entry.focusType && !editorState.activeGroupId && !visibleGraph().nodes.length;
      insertLibraryEntry(entry, mode);
      closeLibrary();
      if (guided) requestAnimationFrame(()=>requestAnimationFrame(()=>{
        // Wait until the modal has closed and focus/scroll anchoring has settled.
        if (visibleGraph().nodes.some(n=>n.type===entry.focusType)) {
          stage.scrollLeft = 0;
          stage.scrollTop = 0;
          fitGraph();
        }
      }));
    };
    actions.append(button);
  };
  add(
    editorState.libraryTab === "custom"
      ? "Insert group"
      : preferred === "nodes"
        ? "Insert nodes"
        : "Insert group",
    editorState.libraryTab === "custom" ? "group" : preferred,
  );
  if (editorState.libraryTab === "templates")
    add(
      preferred === "nodes" ? "Insert as group" : "Insert as nodes",
      preferred === "nodes" ? "group" : "nodes",
    );
  const download = document.createElement("button");
  download.textContent = "Export";
  download.onclick = () =>
    downloadJSON({
      manifest: createExportManifest({ category: "node-library", assetType: "node-group", name: entry.name, source: { libraryTab: editorState.libraryTab }, files: [{ path: "payload", encoding: "JSON node group" }] }),
      payload: entry,
    }, `hannes-${entry.name.replace(/[^a-z0-9_-]/gi, "-")}.json`);
  actions.append(download);
  if (savedIndex !== null) {
    if (editorState.libraryTab === "custom") {
      const edit = document.createElement("button");
      edit.textContent = "Edit";
      edit.onclick = () => openTemplateDialog(savedIndex);
      actions.append(edit);
      const duplicate = document.createElement("button");
      duplicate.textContent = "Duplicate";
      duplicate.onclick = () => {
        const copy = duplicateLibraryEntry(entry, editorState.libraryEntries);
        editorState.libraryEntries.push(copy);
        if (!persistLibrary()) {
          editorState.libraryEntries.pop();
          return;
        }
        renderLibrary();
        setMessage(`Duplicated ${entry.name} as ${copy.name}.`);
      };
      actions.append(duplicate);
    }
    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.onclick = async () => {
      const templates = editorState.libraryTab === "templates";
      if (!await libraryConfirm("Remove library entry", `Remove ${entry.name} from your library?`, "Remove")) return;
      const savedIndex = (templates ? editorState.userTemplates : editorState.libraryEntries).indexOf(entry);
      if (savedIndex < 0) return;
      if (templates) {
        const previous = editorState.userTemplates.splice(savedIndex, 1)[0];
        if (!persistTemplates()) editorState.userTemplates.splice(savedIndex, 0, previous);
      } else {
        const previous = editorState.libraryEntries.splice(savedIndex, 1)[0];
        if (!persistLibrary()) editorState.libraryEntries.splice(savedIndex, 0, previous);
      }
      renderLibrary();
    };
    actions.append(remove);
  }
  item.append(label, actions);
  return item;
}

export function renderPresets() {
  renderLibrary();
}

export function renderLibrary() {
  // Sync programmatic changes too (asset/script pickers and template links).
  const search = $("hannes-library-search");
  search.dataset.searchActive = String(Boolean(search.value.trim()));
  const pane = $("hannes-library-results");
  pane.replaceChildren();
  $("assets-import-json-control")?.remove();
  $("assets-filter-host").replaceChildren();
  const custom = editorState.libraryTab === "custom";
  const scripts = editorState.libraryTab === "scripts";
  const assets = editorState.libraryTab === "assets";
  $("assets-add-status").hidden = !assets || !$("assets-add-status").textContent;
  $("assets-library-actions").hidden = !assets;
  $("assets-filter-host").hidden = !assets;
  $("hannes-library-custom-actions").hidden = !custom;
  $("hannes-library-script-hint").hidden = !scripts;
  $("hannes-library-modal").classList.toggle("assets-mode", assets);
  $("hannes-library-assets")?.classList.toggle("active", assets);
  $("hannes-library-scripts").classList.toggle("active", scripts);
  $("hannes-library-script-category").hidden = !scripts;
  const scriptTools = $("hannes-library-script-tools");
  scriptTools.replaceChildren();
  scriptTools.hidden = !scripts;
  $("hannes-library-templates").classList.toggle("active", !custom && !scripts && !assets);
  $("hannes-library-custom").classList.toggle("active", custom);
  $("hannes-library-manage").hidden = !custom;
  $("hannes-library-level").hidden = custom || scripts || assets;
  $("hannes-library-category").hidden = custom || scripts || assets;
  if (assets) {
    const target = assetTarget;
    void renderAssets(pane, $("hannes-library-search").value.trim(), {
inUse: id => referencesAsset([editorState.graph, editorState.groups], id), select: target?.commit ? async record => {
        if (assetTarget !== target) throw Error("Asset selection expired.");
        await target.commit(record, () => assetTarget === target);
        if (assetTarget === target) closeLibrary();
      } : null, includePbr: target?.includePbr ?? true, includePresets: target?.includePresets ?? true, includeBiomeSetups: target?.includeBiomeSetups ?? true, onlyKind: target?.onlyKind || '', initialKind: target?.initialKind || '', allowManage: false, allowJsonImport: true, listLayout: true, filterHost: $("assets-filter-host"), actionHost: $("assets-library-actions"), onCollectionNavigate: () => { search.value = ""; search.dataset.searchActive = "false"; }    
});
    return;
  }
  if (scripts) {
    renderScripts(pane);
    return;
  }
  const entries = custom
    ? sortLibraryEntries(editorState.libraryEntries).map(({ entry, index }) => ({
      entry,
      savedIndex: index,
    }))
    : [
      ...allTemplates().map((entry) => ({ entry })),
      ...sortLibraryEntries(editorState.userTemplates).map(({ entry, index }) => ({
        entry,
        savedIndex: index,
      })),
    ];
  const query = $("hannes-library-search").value.trim().toLowerCase();
  const level = custom ? "" : $("hannes-library-level").value;
  const category = custom ? $("hannes-library-custom-category").value : $("hannes-library-category").value;
  const showHidden = custom && $("hannes-library-show-hidden").checked;
  const filtered = entries.filter(({ entry }) =>
    (!level || entry.learningLevel === level) &&
    (!custom || showHidden || customNodeVisible(entry)) &&
    (!category || (custom ? customNodeCategory(entry) : entry.category) === category) &&
    (!custom && query.startsWith("template:")
      ? starterTemplates.includes(entry) && entry.rootGroupId === query.slice(9).trim()
      : !custom && query.startsWith("node:")
        ? templateNodeTypes(entry).includes(query.slice(5).trim())
        : `${entry.name} ${entry.description} ${entry.category ?? ""} ${custom ? "" : templateNodeTypes(entry).map(type => `${type} ${defs.get(type)?.label ?? ""}`).join(" ")}`.toLowerCase().includes(query)),
  );
  for (const record of filtered)
    pane.append(libraryItem(record.entry, { savedIndex: record.savedIndex ?? null }));
  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.textContent = "No matching entries.";
    pane.append(empty);
  }
}
