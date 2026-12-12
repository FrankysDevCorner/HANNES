/** Shared lesson data and read-only presentation for the Academy and offline guide. */
import lessonData from './lessons.json' with { type: 'json' };
import { starterTemplates } from '../editor/library/starter-templates.js';
import { templateTerminal } from '../editor/library/template-terminal.js';
import { mascotEnabled } from '../mascot/preferences.js';
import { getOperation } from '../engine/nodes/registry.js';
export const lessons = Object.freeze(lessonData);
export const lessonTemplate = id => starterTemplates.find(e => e.rootGroupId === `terraforge-starter-${id}`);
import { escapeText } from '../shared/html-escape.js';
export { escapeText };
const esc = escapeText;
export const lessonNumber = i => String(i + 1).padStart(2, '0');
/** Derive actual wiring (including generated terminal) from the shipped template. */
export function lessonWiring(entry) {
    const root = entry.groups.find(g => g.id === entry.rootGroupId);
    const terminal = templateTerminal(entry, root, 'academy-terminal', b => b.from);
    const nodes = [...root.nodes, ...(terminal?.stages ?? []), ...(terminal ? [terminal.node] : [])];
    const byId = new Map(nodes.map((n, i) => [n.id, { ...n, index: i + 1 }]));
    const name = n => n.type === 'group' ? entry.groups.find(g => g.id === n.groupId)?.name ?? 'Group' : getOperation(n.type)?.label ?? n.type;
    const port = (n, id, dir) => getOperation(n.type)?.[dir]?.find(p => p.id === id)?.label ?? id;
    const wires = [...root.connections, ...(terminal?.connections ?? [])].map(c => {
        const a = byId.get(c.from.node), b = byId.get(c.to.node);
        return { from: `${a.index}. ${name(a)} · ${port(a, c.from.output, 'outputs')}`, to: `${b.index}. ${name(b)} · ${port(b, c.to.input, 'inputs')}` };
    });
    return { nodes: nodes.map(n => name(n)), wires };
}
function templateCard(id, interactive, assetBase) {
    const entry = lessonTemplate(id);
    if (!entry)
        throw Error(`Missing Academy template ${id}`);
    const { nodes, wires } = lessonWiring(entry);
    return `<section class="academy-example"><div class="academy-example-top"><img loading="lazy" src="${esc(assetBase)}/template-thumbnails/${esc(entry.rootGroupId)}.png" alt="Calculated preview of ${esc(entry.name)}" width="96" height="96"><div><h4>${esc(entry.name)}</h4><p class="academy-muted">${esc(entry.learningLevel)} · ${esc(entry.category)}</p><p>${esc(entry.description)}</p>${interactive ? `<button type="button" data-template="${esc(id)}">Open template</button>` : '<p class="academy-muted">Library → Templates → search this exact name → Insert nodes</p>'}</div></div><details class="academy-wiring"><summary>Inspect example wiring (${nodes.length} nodes, ${wires.length} connections)</summary><p class="academy-muted">Node numbers refer to recipe order, not screen positions. Generated output nodes are included. World Studio source references and nested groups are not ordinary root wires.</p><ol>${nodes.map(n => `<li>${esc(n)}</li>`).join('')}</ol>${wires.length ? `<table><thead><tr><th>From output</th><th>To input</th></tr></thead><tbody>${wires.map(w => `<tr><td>${esc(w.from)}</td><td>${esc(w.to)}</td></tr>`).join('')}</tbody></table>` : '<p>No explicit root wires.</p>'}</details></section>`;
}
export function renderLesson(lesson, { interactive = false, assetBase = '../assets' } = {}) {
    const index = lessons.indexOf(lesson);
    const nodeLinks = lesson.nodes.map(type => {
        const label = getOperation(type)?.label;
        if (!label)
            throw Error(`Missing Academy node ${type}`);
        return interactive ? `<button type="button" data-node="${esc(type)}">${esc(label)}</button>` : `<span>${esc(label)}</span>`;
    }).join('');
    const fieldNote = lesson.fieldNote ? `<aside class="academy-field-note">${interactive && mascotEnabled() ? `<img src="./src/mascot/hannes.svg" alt="" width="48" height="59">` : ''}<div><strong>Field note</strong><p>${esc(lesson.fieldNote)}</p></div></aside>` : '';
    return `<p class="academy-eyebrow">Lesson ${lessonNumber(index)} · ${esc(lesson.section ? lesson.section + " · " : "")}${esc(lesson.level)} · approx. ${lesson.minutes} min</p><h2>${esc(lesson.title)}</h2><p class="academy-intro">${esc(lesson.intro)}</p><p class="academy-goal"><strong>What you’ll discover</strong><br>${esc(lesson.goal)}</p>${fieldNote}${lesson.fundamentals ? `<h3>Behind the Algorithms</h3>${lesson.fundamentals.map(p => `<p>${esc(p)}</p>`).join('')}` : ''}${lesson.visual ? `<figure class="academy-visual"><img src="${esc(assetBase)}/academy/${esc(lesson.visual)}.svg" alt="${esc(lesson.title)} — schematic overview"><figcaption>Illustrated overview, not a live screenshot.</figcaption></figure>` : ''}${lesson.templates.length ? `<h3>Practice examples</h3><p class="academy-muted">Calculated template previews, not live screenshots. Use a saved, empty root graph for each new example. Inserting a template adds nodes to the current graph; it does not replace your work.</p>${templateCard(lesson.templates[0], interactive, assetBase)}` : ''}<h3>Step by step</h3><ol class="academy-steps">${lesson.steps.map(step => `<li>${esc(step)}</li>`).join('')}</ol><h3>Check your result</h3><p>${esc(lesson.check)}</p><h3>Try it yourself</h3><p>${esc(lesson.challenge)}</p><h3>If something goes wrong</h3><p>${esc(lesson.troubleshooting)}</p>${lesson.templates.length > 1 ? `<h3>More practice examples</h3>${lesson.templates.slice(1).map(id => templateCard(id, interactive, assetBase)).join('')}` : ''}${lesson.nodes.length ? `<h3>Node Handbook</h3><p class="academy-muted">${interactive ? 'Open a node reference for ports, parameters and related templates. Return to Academy using the toolbar.' : 'Search these node names in the in-app Node Handbook for live ports, parameters and related templates.'}</p><div class="academy-node-links">${nodeLinks}</div>` : ''}`;
}

// Both entry points should send learners to the same most specific lesson.
export function relatedLessons(type) {
    const matches = lessons.filter(lesson => lesson.nodes?.includes(type));
    if (!matches.length) return matches;
    const topic = (getOperation(type)?.label ?? type).toLowerCase();
    const priority = lesson => lesson.title.toLowerCase().includes(topic) ? 0 :
        lesson.section === "Getting Started" ? 2 : 1;
    return matches.sort((a, b) => priority(a) - priority(b) || a.nodes.length - b.nodes.length);
}
