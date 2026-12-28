"""Validate actual staged distributions, including engine behavior after relocation."""
import importlib.util
from pathlib import Path
import subprocess
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('pack', ROOT / 'tools/package_distribution.py')
pack = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pack)

class Distribution(unittest.TestCase):
    def test_packages(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            for kind in ('user', 'itch'):
                archive = tmp / (kind + '.zip')
                pack.build(ROOT, archive, kind == 'itch')
                target = tmp / kind
                with zipfile.ZipFile(archive) as z:
                    self.assertIsNone(z.testzip())
                    z.extractall(target)
                for name in ('index.html', 'LICENSE', 'THIRD-PARTY-NOTICES.md', 'docs/ACADEMY.html', 'tools/task-monitor/index.html', 'vendor/quickjs/runtime.js'):
                    self.assertTrue((target / name).is_file(), name)
                self.assertFalse((target / 'tests').exists())
                self.assertFalse((target / 'game').exists())
                self.assertFalse((target / 'docs/development').exists())
                self.assertEqual((target / 'start-hannes.bat').exists(), kind == 'user')
                self.assertEqual((target / 'tools/serve_local.py').exists(), kind == 'user')
                if kind == 'itch':
                    self.assertLessEqual(len(list(target.rglob('*'))), 1000)
                for folder in ('assets', 'vendor'):
                    for source in (ROOT / folder).rglob('*'):
                        if source.is_file():
                            self.assertEqual(source.read_bytes(), (target / source.relative_to(ROOT)).read_bytes())
                # Run actual registry and graph from each distribution, compare exact output.
                code = '''import {listOperations,executeOperation} from './src/engine/nodes/registry.js';
import {evaluateGraph} from './src/engine/core/graph.js';
import {generateTexture} from './src/engine/textures/texture-generator.js';
import {createHash} from 'node:crypto';
const maps=generateTexture({type:'sand',resolution:256}).maps;
const textureHashes=Object.values(maps).map(bytes=>createHash('sha256').update(bytes).digest('hex'));
const nodes=[{id:'n',type:'noise',parameters:{resolution:32,seed:42}},{id:'o',type:'output'}];
const connections=[{from:{node:'n',output:'heightmap'},to:{node:'o',input:'heightmap'}}];
const r=evaluateGraph({nodes,connections});
const hex=executeOperation('hex-grid',{}, {resolution:32,seed:42});
const layout=executeOperation('settlement-layout',{heightmap:r.nodeOutputs.get('n').get('heightmap')},{seed:42});
console.log(JSON.stringify([textureHashes,listOperations(),Array.from(r.nodeOutputs.get('n').get('heightmap').data),Object.fromEntries(Object.entries(hex).map(([id,map])=>[id,Array.from(map.data)])),Object.fromEntries(Object.entries(layout).map(([id,map])=>[id,Array.from(map.data)]))]));'''
                def run(path):
                    return subprocess.check_output(['node','--input-type=module','-e',code],cwd=path)
                self.assertEqual(run(ROOT),run(target))

if __name__ == '__main__':
    unittest.main()
