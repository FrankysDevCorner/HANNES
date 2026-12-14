import { addWindowClose } from '../shared/dialogs/window-close.js';
// A grant belongs to one open project, expanded node ID and exact source.
// Never serialize it with the document or read consent from imported data.
let project = new AbortController();
const approved = new Set();
let pending = null;

export function resetScriptExecutionPermission() {
  project.abort();
  project = new AbortController();
  approved.clear();
}

export function scriptProjectSignal() {
  return project.signal;
}

export function reachableScripts(graph, targets) {
  const byId = new Map(graph.nodes.map(node => [node.id, node]));
  const stack = [...targets], visited = new Set(), scripts = [];
  while (stack.length) {
    const id = stack.pop();
    if (visited.has(id)) continue;
    visited.add(id);
    const node = byId.get(id);
    if (node?.type === 'script-heightmap') scripts.push(node);
    for (const edge of graph.connections) {
      if (edge.to?.node === id) stack.push(edge.from?.node);
    }
  }
  return scripts;
}

async function fingerprint({id, source}) {
  if (!globalThis.crypto?.subtle) return null;
  // JSON preserves lone surrogates and unambiguously separates key fields.
  const bytes = new TextEncoder().encode(JSON.stringify(['heightmap-js-v1', 'isolated-quickjs-v1', id, source]));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function requestScriptExecutionPermission(nodes, signal) {
  const session = project.signal;
  const cancelled = () => session.aborted || signal?.aborted;
  if (cancelled() || !nodes?.length || !globalThis.document?.body) return false;
  const unique = new Map();
  for (const node of nodes) {
    const source = node.parameters?.source ?? 'return height;';
    if (typeof source !== 'string' || source.length > 65536 || typeof node.id !== 'string') return false;
    unique.set(JSON.stringify([node.id, source]), {id:node.id, source});
  }
  const entries = [...unique.values()];
  await Promise.all(entries.map(async entry => { entry.key = await fingerprint(entry); }));
  // Serialize competing preview/export prompts. Recheck the exact set after waiting.
  while (pending && !cancelled()) await pending;
  if (cancelled()) return false;
  const missing = entries.filter(entry => !approved.has(entry.key));
  if (!missing.length) return true;
  const decision = promptForScripts(missing, session, signal);
  pending = decision;
  try {
    if (!await decision || cancelled()) return false;
    for (const entry of missing) if (entry.key) approved.add(entry.key);
    return true;
  } finally {
    if (pending === decision) pending = null;
  }
}

function promptForScripts(entries, session, signal) {
  const dialog = document.createElement("dialog");
  dialog.className = "hannes-library-dialog script-execution-permission";
  dialog.setAttribute("aria-labelledby", "script-execution-title");

  const heading = document.createElement("header");
  const title = document.createElement("strong");
  title.id = "script-execution-title";
  title.textContent = "Run Script Nodes?";
  heading.append(title);

  const message = document.createElement("p");
  message.textContent = "Only run code you trust. Scripts run in an isolated JavaScript engine without browser network or storage APIs. Review the scripts below. " +
    (entries.every(entry => entry.key)
      ? "Approval lasts until the project closes and applies only to these nodes and code versions."
      : "Approval applies to this run only.");
  const list = document.createElement('div');
  list.style.overflow = 'auto';
  for (const entry of entries) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = "Script Node " + entry.id;
    const source = document.createElement('pre');
    source.textContent = entry.source;
    details.append(summary, source);
    list.append(details);
  }

  const actions = document.createElement("footer");
  actions.className = "hannes-template-actions";
  const deny = document.createElement("button");
  deny.type = "button";
  deny.textContent = "Keep scripts disabled";
  const allow = document.createElement("button");
  allow.type = "button";
  allow.className = "hannes-action-primary";
  allow.textContent = "Run listed scripts";
  actions.append(deny, allow);
  dialog.append(heading, message, list, actions);

  return new Promise(resolve => {
    const cancel = () => { if (dialog.open) dialog.close("cancel"); };
    const finish = allowed => {
      session.removeEventListener('abort', cancel);
      signal?.removeEventListener('abort', cancel);
      dialog.remove();
      resolve(allowed);
    };
    dialog.addEventListener("close", () => finish(dialog.returnValue === "allow"), {once:true});
    deny.addEventListener("click", () => dialog.close("deny"));
    addWindowClose(heading, deny);
    allow.addEventListener("click", () => dialog.close("allow"));
    session.addEventListener('abort', cancel, {once:true});
    signal?.addEventListener('abort', cancel, {once:true});
    document.body.append(dialog);
    try {
      dialog.showModal();
      deny.focus();
    } catch {
      finish(false);
    }
  });
}
