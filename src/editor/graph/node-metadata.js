/** Pure node identity and definition helpers, independent of graph mutations. */
import { definitionForNode } from "../../engine/groups/group-authoring.js";
import { GROUP_INPUT_ID, GROUP_OUTPUT_ID, editorState } from "../app/state.js";

export const isBoundaryId = (id) => id === GROUP_INPUT_ID || id === GROUP_OUTPUT_ID;
export const nodeDefinition = (node) => definitionForNode(node, editorState.groups);
