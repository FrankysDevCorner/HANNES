import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { migrateSettings, readSetting } from '../src/shared/storage-migration.js';
import { mascotEnabled } from '../src/mascot/preferences.js';
import { readTerrainResolution } from '../src/editor/project/terrain-resolution.js';
import { validateProject } from '../src/editor/project/project.js';
import { parseLibraryEntry } from '../src/editor/library/library.js';
import { starterTemplates } from '../src/editor/library/starter-templates.js';
import { isHannesExportManifest, createExportManifest } from '../src/editor/export/shared/export-manifest.js';

function storageOf(entries) {
  const values = new Map(Object.entries(entries));
  return {
    get length() { return values.size; },
    key: i => [...values.keys()][i],
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
}

test('migrate all known preferences and dynamic tabs without rewriting values', () => {
  const regular = [
    'academy-progress-v1', 'benchmark-history-v1', 'default-terrain-resolution-v1',
    'dock-tree-v1', 'evaluation-cache-mib-v1', 'library-rail-collapsed', 'node-favorites-v1',
    'node-handbook-geometry-v1', 'node-library-v1', 'performance-button-v1', 'templates-v1',
    'ui-scale-v1', 'workspace-v1', 'panel-tab-v1:props', 'panel-tab-v1:previews',
  ];
  const mascot = ['mascot-enabled','mascot-position','mascot-workspace-visible','node-help-mode',
    'personality','voice','walking'].map(name => 'hannes-' + name + '-v1');
  const keys = [...regular, ...mascot].map(s => 'terraforge-' + s).concat('terraforge.script-library.v1');
  const input = Object.fromEntries(keys.map((key,i) => [key, JSON.stringify({i,title:'terraforge-user-text'})]));
  const storage = storageOf({...input, 'terraforge-unrelated':'original'});
  migrateSettings(storage);
  migrateSettings(storage);
  for (const key of keys) {
    assert.equal(storage.getItem(key.replace(/^terraforge(-hannes)?/, 'hannes')), input[key]);
    assert.equal(storage.getItem(key), null);
  }
  assert.equal(storage.getItem('terraforge-unrelated'), 'original');
});

test('existing HANNES settings win, including empty strings', () => {
  const s = storageOf({'hannes-ui-scale-v1':'','terraforge-ui-scale-v1':'0.8',
    'terraforge-hannes-mascot-enabled-v1':'true','hannes-mascot-enabled-v1':'false'});
  migrateSettings(s);
  assert.equal(readSetting(s,'hannes-ui-scale-v1'),'');
  assert.equal(mascotEnabled(s),false);
});

test('quota, blocked storage and failed verification preserve original values', () => {
  const s = storageOf({'terraforge-default-terrain-resolution-v1':'512',
    'terraforge-hannes-mascot-enabled-v1':'false'});
  s.setItem = () => { throw Error('quota'); };
  migrateSettings(s);
  assert.equal(readTerrainResolution(s),512);
  assert.equal(mascotEnabled(s),false);
  s.setItem = () => {};
  migrateSettings(s);
  assert.equal(s.getItem('terraforge-default-terrain-resolution-v1'),'512');
  assert.doesNotThrow(() => migrateSettings({get length() { throw Error('blocked'); }}));
});

test('asset aliases are read-only and do not reopen old projects', () => {
  const manifest = createExportManifest({category:'node-library',assetType:'node-group',name:'test'});
  assert.equal(manifest.format,'hannes-export-manifest');
  manifest.format = 'terraforge-export-manifest';
  assert.ok(isHannesExportManifest(manifest));
  const payload = {...starterTemplates[0],format:'terraforge-node-library'};
  assert.equal(parseLibraryEntry(JSON.stringify({manifest,payload})).format,'hannes-node-library');
  assert.throws(() => validateProject({format:'hannes-project',version:2}),/unsupported project version/);
  assert.throws(() => validateProject({format:'terraforge-project',version:3}),/expected a HANNES project/);
});

test('all starter and showcase IDs resolve to renamed thumbnails', () => {
  const ids = new Set(starterTemplates.map(t => t.rootGroupId));
  for (const id of ids) {
    assert.ok(id.startsWith('hannes-starter-'));
    assert.ok(existsSync(new URL('../assets/template-thumbnails/'+id+'.png',import.meta.url)),id);
  }
  const manifest = JSON.parse(readFileSync(new URL('../assets/startup-showcase/manifest.json',import.meta.url)));
  for (const item of manifest) assert.ok(ids.has(item.template),item.template);
});

test('both mascot sources show the same centered H', () => {
  for (const file of ['hannes.svg','ui/mascot-view.js']) {
    const svg = readFileSync(new URL('../src/mascot/'+file,import.meta.url),'utf8').replaceAll('\\"','"');
    assert.match(svg,/<text[^>]+x="71.5" y="40.5"[^>]+text-anchor="middle"[^>]*>H<\/text>/);
    assert.ok(!svg.includes('>TF'));
  }
});

test('existing script and material presets remain usable with HANNES exports', async () => {
  const { importScript, exportScript } = await import('../src/editor/library/script-library.js');
  const { importMaterialPresetPackage, exportMaterialPresetPackage } =
    await import('../src/editor/assets/material-preset-package.js');
  const script = exportScript({id:'s',title:'Example',description:'',source:'return 0;'});
  assert.equal(script.payload.format,'hannes-script');
  script.payload.format = 'terraforge-script';
  script.manifest.format = 'terraforge-export-manifest';
  assert.equal(importScript(script,'copy').source,'return 0;');
  const preset = {name:'Sand',version:1,format:'terraforge-material-preset',layers:[{height:0,color:'#987654'}]};
  const data = await importMaterialPresetPackage(new File([JSON.stringify(preset)],'sand.json'));
  assert.deepEqual(data.layers,preset.layers);
  const zip = await exportMaterialPresetPackage(data);
  const roundTrip = await importMaterialPresetPackage(new File([zip],'sand.zip'));
  assert.deepEqual(roundTrip,data);
});
