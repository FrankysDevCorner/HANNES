import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPORT_MODES, nodeExportModes } from '../src/editor/export/dialogs/export-modes.js';

const withPorts = { outputs: [{ id: 'heightmap', type: 'heightmap' }] };
const terminal = { outputs: [] };

test('Export modes preserve the specialized terrain defaults and all outputs', () => {
    assert.equal(EXPORT_MODES.godot,'Godot Terrain (.glb)');
    assert.equal(EXPORT_MODES.world,'Game Source (.world.zip)');
    for (const type of ['output', 'terrain-output-material']) {
        assert.deepEqual(nodeExportModes({ type }, terminal), ['maps', 'godot', 'world', 'outputs']);
    }
    assert.deepEqual(nodeExportModes({ type: 'terrain-output-simple' }, terminal), ['simple', 'godot', 'world', 'outputs']);
});
test('Export modes retain seamless tile ZIP as the default and optional Godot export', () => {
    assert.deepEqual(nodeExportModes({ type: 'seamless-terrain-output' }, terminal), ['outputs', 'godot']);
    for (const type of ['world','seamless-terrain','terrain-composer']) {
        assert.deepEqual(nodeExportModes({ type }, withPorts), ['outputs']);
    }
});
test('Export modes retain separate portable presets for both material layer nodes', () => {
    for (const type of ['height-material-layers','pbr-material-layers']) {
        assert.deepEqual(nodeExportModes({ type }, withPorts), ['outputs','preset']);
    }
});
test('Export modes expose only evaluated output ZIP for ordinary and grouped nodes', () => {
    for (const type of ['noise','script-heightmap','group']) {
        assert.deepEqual(nodeExportModes({ type }, withPorts), ['outputs']);
    }
    assert.deepEqual(nodeExportModes({ type:'group' }, terminal), []);
    assert.deepEqual(nodeExportModes({ type:'example' }), []);
    assert.deepEqual(nodeExportModes(null, withPorts), []);
    assert.equal(new Set(Object.values(EXPORT_MODES)).size, 6);
});
