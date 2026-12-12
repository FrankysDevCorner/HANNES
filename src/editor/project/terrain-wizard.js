import { editorState } from '../app/state.js';
import { loadDefault } from '../app/default-graph.js';
import { starterTemplates } from '../library/starter-templates.js';
import { insertLibraryEntry } from '../library/dialogs/library-dialog.js';
import { beginHistoryBatch, endHistoryBatch } from './history-controller.js';
import { autoArrangeGraph } from '../graph/view-transform.js';
import { select } from '../graph/selection.js';
import { setMessage } from '../graph/model.js';
import { legacyResolution } from './terrain-resolution.js';
import { libraryDialog, libraryConfirm } from '../shared/dialogs/form-dialog.js';
const choices = [['green-horizons', 'Rolling hills'], ['atlas-of-stone', 'Mountains'], ['silk-sea', 'Desert'], ['forgotten-paradise', 'Island'], ['emerald-valley', 'River valley'], ['emerald-kingdom', 'Stylized landscape'], ['cartoon-canyon', 'Stylized canyon'], ['polygon-peaks', 'Low-poly mountains'], ['clay-island', 'Clay island'], ['painted-frontier', 'Painted landscape'], ['blockworld', 'Voxel terrain']];
let busy = false;
export async function openTerrainWizard() {
    if (busy)
        return;
    busy = true;
    try {
        const size = legacyResolution();
        const result = await libraryDialog('New Project', [{ key: 'terrain', label: 'Starting terrain', options: [{ label: 'Empty graph', value: '' }, ...choices.map(([value, label]) => ({ value, label, preview: `./assets/template-thumbnails/terraforge-starter-${value}.png` }))] }], 'Create', `Start from scratch or create an editable terrain graph. Default resolution: ${size} × ${size}.`);
        if (!result)
            return;
        const entry = starterTemplates.find(e => e.rootGroupId === `terraforge-starter-${result.terrain}`);
        if (result.terrain && !entry)
            throw Error('Terrain template unavailable.');
        if ((editorState.graph.nodes.length || editorState.groups.length || editorState.graph.frames?.length || editorState.snapshots.length) && !await libraryConfirm('Replace graph', 'Start a new project with an empty snapshot list? Save your project first if needed. You can undo this action.', 'Replace'))
            return;
        beginHistoryBatch(true);
        try {
            document.dispatchEvent(new Event("hannes:project-switch"));
            document.dispatchEvent(new CustomEvent("hannes:restore-context", {detail:{settings:{},snapshots:[]}}));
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
