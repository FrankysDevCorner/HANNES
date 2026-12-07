/** Shared editor state: DOM anchors, caches and the mutable `state` object. */
import { $ } from "../../shared/dom.js";
import { listOperations } from "../../engine/nodes/registry.js";
import { EvaluationScheduler } from "../evaluation/evaluation-scheduler.js";
import { DiagnosticCache } from "../evaluation/diagnostic-cache.js";
import { createHistory } from "../project/history.js";

export const defs = new Map(listOperations().map((d) => [d.type, d]));
export { $ };
export const stage = $("graph-stage");
export const content = $("graph-content");
export const nodesLayer = $("nodes-layer");
export const wires = $("wires");
export const minimap = $("graph-minimap");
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
export const CACHE_LIMIT = 160;
export const scheduler = new EvaluationScheduler((message) =>
  editorState.evaluationWorker.postMessage(message),
  () => editorState.evaluationWorker?.onerror?.(),
);
export const positions = new Map();
export const previews = new Set();
export const vectorPreviewModes = new Map();
export const framesLayer = $("frames-layer");
export const compareChoice = { before: "", after: "" };
export const LIBRARY_STORAGE_KEY = "terraforge-node-library-v1";
export const TEMPLATE_STORAGE_KEY = "terraforge-templates-v1";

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
  graph: { nodes: [], connections: [] },
  snapshots: [],
  snapshotPreview: null,
  selectedMainOutputId: null,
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
