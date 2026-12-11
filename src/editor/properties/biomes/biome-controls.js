/** Inline Biome Designer controls, following the Heightmap Materials property cards. */
import { biomeConfig, MAX_BIOMES } from '../../../engine/nodes/masks/biome-designer/implementation.js';
import { captureHistory, commitHistory } from '../../project/history-controller.js';
import { evaluate } from '../../evaluation/evaluate.js';
import { render } from '../../graph/node-view.js';
import { visibleGraph } from '../../groups/group-navigation.js';
export function renderBiomeControls(node, pane) {
    const current = () => biomeConfig(node.parameters);
    function update(mutator) {
        const next = current().map((b, i) => ({ ...node.parameters.biomes?.[i], ...b }));
        mutator(next);
        biomeConfig({ biomes: next }); // validate before committing
        const before = captureHistory();
        node.parameters.biomes = next;
        const graph = visibleGraph();
        graph.connections = graph.connections.filter(c => (c.from.node !== node.id || !/^biome[1-8]$/.test(c.from.output) || Number(c.from.output.slice(5)) <= next.length) && (c.to.node !== node.id || !/^mask[1-8]$/.test(c.to.input) || Number(c.to.input.slice(4)) <= next.length));
        commitHistory(before);
        render();
        evaluate();
        renderBiomeControlsContent();
    }
    const container = document.createElement('section');
    container.className = 'biome-property-controls';
    pane.append(container);
    function renderBiomeControlsContent() {
        container.replaceChildren();
        const biomes = current();
        const intro = document.createElement('p');
        intro.textContent = `Biome definitions · ${biomes.length} / ${MAX_BIOMES}`;
        container.append(intro);
        biomes.forEach((biome, index) => {
            const card = document.createElement('div');
            card.className = 'property material-layer-property';
            const header = document.createElement('div');
            header.className = 'material-layer-header';
            const heading = document.createElement('strong');
            heading.textContent = `Biome ${String(index + 1).padStart(2, '0')}`;
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'material-layer-remove';
            remove.textContent = '×';
            remove.title = 'Remove biome';
            remove.disabled = biomes.length <= 1;
            remove.addEventListener('click', () => update(list => list.splice(index, 1)));
            header.append(heading, remove);
            card.append(header);
            for (const [key, labelText] of [['name', 'Name'], ['color', 'Color']]) {
                if (['height', 'temp', 'moist'].includes(key)) {
                    appendBiomeNumericField(card, { label: labelText, value: biome[key], defaultValue: BIOME_DEFAULTS[index]?.[key] ?? .5, onCommit: value => update(list => { list[index][key] = value; }) });
                    continue;
                }
                const label = document.createElement('label');
                label.className = 'material-layer-field';
                const span = document.createElement('span');
                span.textContent = labelText;
                const input = document.createElement('input');
                input.type = key === 'name' ? 'text' : key === 'color' ? 'color' : 'number';
                input.value = biome[key];
                if (input.type === 'number') {
                    input.min = '0';
                    input.max = '1';
                    input.step = '0.01';
                }
                if (key === 'name')
                    input.maxLength = 64;
                input.addEventListener('change', () => {
                    const value = input.type === 'number' ? input.valueAsNumber : input.value;
                    if (key === 'name' && !String(value).trim()) {
                        input.value = biome[key];
                        return;
                    }
                    if (input.type === 'number' && (!Number.isFinite(value) || value < 0 || value > 1)) {
                        input.value = biome[key];
                        return;
                    }
                    update(list => { list[index][key] = value; });
                });
                label.append(span, input);
                card.append(label);
            }
            const region = biome.region;
            const regionNote = document.createElement("p");
            regionNote.className = "hint";
            regionNote.textContent = biome.distribution.mode === "mask" ? `Connect Mask Painter → Biome ${index + 1} mask` : `Distribution: ${biome.distribution.mode} · edit in Biome Studio`;
            card.append(regionNote);
            container.append(card);
        });
        const add = document.createElement('button');
        add.type = 'button';
        add.className = 'property-add-button';
        add.textContent = 'Add biome';
        add.disabled = biomes.length >= MAX_BIOMES;
        add.addEventListener('click', () => update(list => list.push({ name: `Biome ${list.length + 1}`, color: '#809080', height: .5, temp: .5, moist: .5, distribution: { mode: 'height', min: .3, max: .7, transition: .1 }, region: { source: "mask", x: .5, y: .5, size: .3, softness: .2 } })));
        container.append(add);
    }
    renderBiomeControlsContent();
}
