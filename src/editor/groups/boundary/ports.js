import { definitionForNode } from "../../../engine/groups/group-authoring.js";
import { GROUP_INPUT_ID, GROUP_OUTPUT_ID, editorState } from "../../app/state.js";
import { groupById } from "../group-navigation.js";

export function boundaryDefinition(id) {
  const group = groupById(editorState.activeGroupId);
  const interfaceDefinition = definitionForNode({ type: "group", groupId: group.id }, editorState.groups);
  if (id === GROUP_INPUT_ID)
    return {
      label: "Group Input",
      inputs: [],
      outputs: interfaceDefinition.inputs.map((p) => ({ ...p })),
      parameters: [],
    };
  if (id === GROUP_OUTPUT_ID)
    return {
      label: "Group Output",
      inputs: interfaceDefinition.outputs.map((p) => ({ ...p })),
      outputs: [],
      parameters: [],
    };
  return null;
}
