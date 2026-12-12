import { transformSnapshots } from "./snapshot-storage.js";
import { loadProjectDocument, validateProject } from "./project.js";
import { MAX_SNAPSHOTS } from "./project-settings.js";
export { MAX_SNAPSHOTS };
export const MAX_PROJECT_BYTES = 32_000_000;
export function makeSnapshot(project, name, description = "", thumbnail = null, now = new Date()) {
  const snapshot = {
    name: name.trim(),
    description: description.trim(),
    createdAt: now.toISOString(),
    thumbnail,
    project: JSON.parse(project),
  };
  validateSnapshots([snapshot]);
  return snapshot;
}
export function validateSnapshots(items) {
  if (!Array.isArray(items) || items.length > MAX_SNAPSHOTS)
    throw new Error("Invalid project: snapshot limit exceeded or invalid list");
  for (const s of items) {
    if (
      !s ||
      typeof s.name !== "string" ||
      !s.name.trim() ||
      s.name.length > 80 ||
      typeof s.description !== "string" ||
      s.description.length > 500 ||
      typeof s.createdAt !== "string" ||
      !Number.isFinite(Date.parse(s.createdAt)) ||
      !(
        s.thumbnail === null ||
        (typeof s.thumbnail === "string" &&
          s.thumbnail.length <= 100000 &&
          /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(s.thumbnail))
      ) ||
      (s.protected !== undefined && typeof s.protected !== "boolean") ||
      !s.project ||
      Object.hasOwn(s.project, "snapshots")
    )
      throw new Error("Invalid project: malformed snapshot");
    validateProject(s.project);
  }
  return items;
}
export function encodeSnapshotProject(project, items) {
  validateSnapshots(items);
  const text = snapshotText(project,items);
  if (new TextEncoder().encode(text).length > MAX_PROJECT_BYTES)
    throw new Error("Project exceeds 32 MB. Export or remove snapshots or reduce image assets.");
  return text;
}
export function snapshotText(project, items) {
  const doc = JSON.parse(project);
  if (Object.hasOwn(doc, "snapshots")) throw Error("Expected a standalone project");
  if (items.length) doc.snapshots = transformSnapshots(doc, items, false);
  return JSON.stringify(doc);
}
export function decodeSnapshotProject(text) {
  if (new TextEncoder().encode(text).length > MAX_PROJECT_BYTES)
    throw Error("Project exceeds 32 MB.");
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    throw Error("Invalid project: malformed JSON");
  }
  const items = Object.hasOwn(doc, "snapshots") ? doc.snapshots : [];
  if (!Array.isArray(items) || items.length > MAX_SNAPSHOTS)
    throw Error("Invalid project: snapshot limit exceeded or invalid list");
  delete doc.snapshots;
  // Resolve shared values before the active graph unpacks its local assets.
  const snapshots = items.length ? transformSnapshots(doc, items, true) : [];
  const loaded = loadProjectDocument(doc);
  return { ...loaded, snapshots: validateSnapshots(snapshots) };
}

// Plan a replacement before touching the list. Never evict to satisfy the byte limit.
export function planSnapshot(items, {snapshotLimit, snapshotPolicy}) {
  if (items.length < snapshotLimit) return {};
  if (items.length > snapshotLimit) return {blocked:"Above the new limit. Clean up snapshots or raise the limit."};
  if (snapshotPolicy === "stop") return {blocked:"Limit reached. Free a slot or raise the limit."};
  const victim = items.reduce((old, item) => item.protected ? old :
    !old || Date.parse(item.createdAt) < Date.parse(old.createdAt) ? item : old, null);
  if (!victim) return {blocked:"All snapshots are protected. Unprotect one or raise the limit."};
  return {victim, ask:snapshotPolicy === "ask"};
}
