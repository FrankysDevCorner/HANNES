/** Shared editor state: DOM anchors, caches and the mutable `state` object. */
import { $ } from "../../shared/dom.js";
import { listOperations } from "../../engine/nodes/registry.js";
import { EvaluationScheduler } from "../evaluation/evaluation-scheduler.js";
import { DiagnosticCache } from "../evaluation/diagnostic-cache.js";
import { createHistory } from "../project/history.js";

export const defs = new Map(listOperations().map((d) => [d.type, d]));
export { $ };
export let stage;
export let content;
export let nodesLayer;
export let wires;
export let minimap;
export const navigationStack = [];
export const groupLayouts = new Map();
export const groupPreviews = new Map();
export const groupViewports = new Map();
export const selection = new Set();
export const GROUP_INPUT_ID = "__group_input__";
export const GROUP_OUTPUT_ID = "__group_output__";
export const boundaryPositions = new Map();
export const history = createHistory(100);
export const evaluationCache = new DiagnosticCache();
export const scheduler = new EvaluationScheduler((message) =>
  editorState.evaluationWorker.postMessage(message),
  () => editorState.evaluationWorker?.onerror?.(),
);
export const positions = new Map();
export const previews = new Set();
export const vectorPreviewModes = new Map();
export let framesLayer;
export const compareChoice = { before: "", after: "" };
export const LIBRARY_STORAGE_KEY = "hannes-node-library-v1";
export const TEMPLATE_STORAGE_KEY = "hannes-templates-v1";

/** Mutable editor state shared across modules (was module-level `let` variables). */
export const editorState = {
  viewport: { x: 0, y: 0, zoom: 1 },
  minimapPending: false,
  minimapDrag: null,
  minimapTransform: null,
  suppressPortClickUntil: 0,
  counter: 0,
  selected: null,
  pending: null,
  resultCallback: () => {},
  comparisonCallback: () => {},
  /** @type {import("../../engine/core/types.js").Graph} */
  graph: { nodes: [], connections: [] },
  snapshots: [],
  snapshotPreview: null,
  selectedMainOutputId: null,
  mainOutputCheck: null,
  /** @type {import("../../engine/core/types.js").Group[]} */
  groups: [],
  activeGroupId: null,
  rootState: null,
  evaluationWorker: null,
  workerAvailable: typeof Worker !== "undefined",
  evaluationRequestId: 0,
  evaluationTrace: null,
  evaluationPhase: "Main graph",
  activeFallback: null,
  previewCache: new Map(),
  framesVisible: true,
  selectedFrame: null,
  graphClipboard: null,
  clipboardPasteCount: 0,
  userTemplates: [],
  libraryEntries: [],
  libraryTab: "templates",
  editingTemplateIndex: null,
  sculpt3DSession: null,
};

/** Bind graph anchors only after workspace fragments have mounted. */
export function initializeGraphAnchors(root = document) {
  const ids = ["graph-stage", "graph-content", "nodes-layer", "wires", "graph-minimap", "frames-layer"];
  const anchors = ids.map(id => {
    const element = root.getElementById(id);
    if (!element) throw new Error(`Missing graph anchor: ${id}`);
    return element;
  });
  [stage, content, nodesLayer, wires, minimap, framesLayer] = anchors;
}
