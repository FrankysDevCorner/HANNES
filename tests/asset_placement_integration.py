"""Generate a Studio world, test the actual Game Web PCK, and reimport its export.

Usage: python tests/asset_placement_integration.py [path/to/Game/web-runtime/index.pck]
Requires Node, native Godot 4.8 and the separate installed Game Developer ZIP.
"""
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from serve_local import game_root_for

godot = shutil.which('godot') or shutil.which('godot4')
pack = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else game_root_for(ROOT)/'web-runtime/index.pck'
script = ROOT/'tests/godot-asset-placement-integration.gd'
if not godot or not pack.is_file():
    raise SystemExit('Install Godot 4.8 and the separate Game Developer runtime first.')

def check(args, cwd, expected):
    run = subprocess.run([godot,'--headless',*map(str,args)], cwd=cwd,
                         text=True,capture_output=True,timeout=180)
    log = run.stdout+run.stderr
    print(log,flush=True)
    if run.returncode or re.search(r'(?m)^(?:SCRIPT ERROR|ERROR):',log) or (expected and expected not in log):
        raise SystemExit('Asset Placement Godot integration failed')

with tempfile.TemporaryDirectory(prefix='hannes-assets-integration-') as name:
    temp=Path(name)
    fixture=temp/'authored.zip'
    archive=temp/'project.zip'
    subprocess.run(['node','--test','--test-name-pattern=Asset Anchors exports four neutral spatial records',
                    'tests/world-export.test.mjs'],cwd=ROOT,
                   env={**os.environ,'HANNES_ASSET_FIXTURE':str(fixture)},check=True)
    check(['--main-pack',pack,'--script',script,'--',fixture,archive],temp,
          'PASS: packed Game imported Asset Placement and exported project')
    standalone=temp/'standalone'
    with zipfile.ZipFile(archive) as z:
        assert {i.filename for i in z.infolist() if not i.is_dir()}=={'project.godot','world.scn','scripts/walker.gd','README.md','LICENSE'}
        z.extractall(standalone)
    check(['--path',standalone,'--editor','--import','--quit'],temp,None)
    check(['--path',standalone,'--script',script,'--','standalone'],temp,
          'PASS: standalone Asset Placement positions, rotations, scale and collision')
print('PASS: Asset Placement independent runtime and project integration')
