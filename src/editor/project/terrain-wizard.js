import { editorState } from '../app/state.js';
import { loadDefault } from '../app/default-graph.js';
import { insertLibraryEntry } from '../library/dialogs/library-dialog.js';
import { beginHistoryBatch, endHistoryBatch } from './history-controller.js';
import { autoArrangeGraph } from '../graph/view-transform.js';
import { select } from '../graph/selection.js';
import { setMessage } from '../graph/model.js';
import { legacyResolution } from './terrain-resolution.js';
import { libraryConfirm } from '../shared/dialogs/form-dialog.js';
import { terrainWizardDialog } from './wizard-dialog.js';
let busy = false;
export async function openTerrainWizard() {
    if (busy)
        return;
    busy = true;
    try {
        const result = await terrainWizardDialog(legacyResolution(), async () =>
            !(editorState.graph.nodes.length || editorState.groups.length || editorState.graph.frames?.length || editorState.snapshots.length) ||
            await libraryConfirm('Replace graph', 'Start a new project with an empty snapshot list? Save your project first if needed. You can undo this action.', 'Replace'));
        if (!result) return;
        const entry = result.entry;
        beginHistoryBatch(true);
        try {
            document.dispatchEvent(new Event("hannes:project-switch"));
            document.dispatchEvent(new CustomEvent("hannes:restore-context", {detail:{settings:{terrainResolution:result.resolution},snapshots:[]}}));
            loadDefault();
            editorState.selectedMainOutputId = null;
            if (entry) {
                insertLibraryEntry(entry, 'nodes');
                if (!editorState.graph.nodes.length)
                    throw Error('Terrain could not be created. Use Undo to restore the previous graph.');
                select(null);
                autoArrangeGraph();
            }
            setMessage(entry ? `Created ${entry.name}. All nodes are editable.` : 'Created an empty graph.');
        }
        finally {
            endHistoryBatch();
        }
    }
    catch (error) {
        setMessage(error.message, true);
    }
    finally {
        busy = false;
    }
}
