import { parseProject } from "./project.js";
export const MAX_SNAPSHOTS = 20;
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
      !s.project ||
      Object.hasOwn(s.project, "snapshots")
    )
      throw new Error("Invalid project: malformed snapshot");
    parseProject(JSON.stringify(s.project));
  }
  return items;
}
export function encodeSnapshotProject(project, items) {
  validateSnapshots(items);
  const doc = JSON.parse(project);
  if (items.length) doc.snapshots = items;
  const text = JSON.stringify(doc, null, 2);
  if (new TextEncoder().encode(text).length > MAX_PROJECT_BYTES)
    throw new Error("Project exceeds 32 MB; remove snapshots or large image assets.");
  return text;
}
export function decodeSnapshotProject(text) {
  const loaded = parseProject(text);
  const doc = JSON.parse(text);
  return {
    ...loaded,
    snapshots: structuredClone(
      validateSnapshots(Object.hasOwn(doc, "snapshots") ? doc.snapshots : []),
    ),
  };
}
