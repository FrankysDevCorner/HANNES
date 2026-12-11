import { visibleGraph } from "../groups/group-navigation.js";
import { libraryConfirm } from '../shared/dialogs/form-dialog.js';
import { editorState, groupLayouts } from '../app/state.js';
import { availableUpdate, sourceEntry, locallyChanged, publishDefinition, planLibraryUpdate } from './manual-updates.js';
import { persistLibrary } from './library-store.js';
import { definitionSignature } from './definition-signature.js';
import { captureHistory, commitHistory } from '../project/history-controller.js';
import { render } from '../graph/node-view.js';
import { select } from '../graph/selection.js';
import { evaluate } from '../evaluation/evaluate.js';
import { validateGroupEditGraph } from "../groups/boundary.js";
import { expandGroups } from "../../engine/groups/groups.js";
import { setMessage } from '../graph/model.js';
export async function publishNode(node) {
  try {
    const previous = sourceEntry(node,editorState.libraryEntries);
    if (!previous || !await libraryConfirm("Publish to Library", `Publish changes to ${previous.name} in the library?${availableUpdate(node,[previous]) ? " This replaces a newer library definition." : ""} Other nodes will not change.`, "Publish")) return;
    if (!visibleGraph().nodes.includes(node) || !editorState.libraryEntries.includes(previous)) return;
    const next = publishDefinition(node,editorState.groups,previous,Object.fromEntries(groupLayouts.get(node.groupId) ?? []));
    const index = editorState.libraryEntries.indexOf(previous);
    editorState.libraryEntries[index]=next;
    if (!persistLibrary()) {editorState.libraryEntries[index]=previous;return;}
    const before = captureHistory();
    node.libraryOrigin={libraryId:next.libraryId,revision:next.revision,definitionSignature:definitionSignature(node.groupId,editorState.groups)};
    render();select(node.id);commitHistory(before);
    setMessage(`Published ${next.name} to the library.`);
  } catch(error) {setMessage(error.message,true);}
}
export async function updateNode(node) {
  try {
    const entry=availableUpdate(node,editorState.libraryEntries);
    if (!entry) return;
    const warning=locallyChanged(node,editorState.groups) ? ' Local graph changes will be replaced.' : '';
    if (!await libraryConfirm("Update from Library", `Update ${node.title || entry.name} from the library?${warning} Other nodes will not change.`, "Update")) return;
    if (!visibleGraph().nodes.includes(node) || availableUpdate(node,editorState.libraryEntries) !== entry) return;
    const plan=planLibraryUpdate(editorState.graph,editorState.groups,editorState.activeGroupId,node.id,entry);
    validateGroupEditGraph(expandGroups(plan.graph,plan.groups));
    const before=captureHistory();
    editorState.graph=plan.graph;editorState.groups=plan.groups;
    for(const g of plan.installed) if(g.editorLayout) groupLayouts.set(g.id,new Map(Object.entries(g.editorLayout)));
    render();select(node.id);evaluate();commitHistory(before);
    setMessage(`Updated ${entry.name} from the library.`);
  } catch(error) {setMessage(error.message,true);}
}
