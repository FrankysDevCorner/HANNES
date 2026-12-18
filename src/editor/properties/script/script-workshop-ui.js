import { createNamedSaveForm } from "../../shared/dialogs/named-save-form.js";
import { openScriptLibrary, saveScript } from "../../library/dialogs/library-dialog.js";
import { scriptApi } from "./script-examples.js";
export function renderScriptExamples(pane, node, input, commit) {
    const section = document.createElement('section');
    section.className = 'script-controls';
    const heading = document.createElement('h4');
    heading.textContent = 'Script Workshop';
    const saveForm = createNamedSaveForm({name:node.title || 'My Script', accessibleLabel:'Script name', maxLength:80, description:'',
      saveLabel:'Save to Library', loadLabel:'Browse Scripts',
      onSave:values=>saveScript(node,input.value,values),
      onLoad:()=>openScriptLibrary(node,input,commit,entry=>saveForm.setValues({name:entry.title,description:entry.description}))
    });
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Script API Reference';
    const api = document.createElement('p');
    api.style.whiteSpace = 'pre-line';
    api.textContent = scriptApi;
    details.append(summary, api);
    section.append(heading, saveForm.form, details);
    pane.append(section);
}
