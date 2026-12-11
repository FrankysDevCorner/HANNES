import { openScriptLibrary, saveScript } from "../../library/dialogs/library-dialog.js";
import { scriptApi } from "./script-examples.js";
export function renderScriptExamples(pane, node, input, commit) {
    const section = document.createElement('section');
    section.className = 'script-controls';
    const heading = document.createElement('h4');
    heading.textContent = 'Script Workshop';
    const browse = document.createElement('button');
    browse.type = 'button';
    browse.textContent = 'Browse Scripts';
    browse.onclick = () => openScriptLibrary(node, input, commit);
    const save = document.createElement('button');
    save.type = 'button';
    save.textContent = 'Save to Library';
    save.onclick = () => saveScript(node, input.value);
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Script API Reference';
    const api = document.createElement('p');
    api.style.whiteSpace = 'pre-line';
    api.textContent = scriptApi;
    details.append(summary, api);
    section.append(heading, browse, save, details);
    pane.append(section);
}
