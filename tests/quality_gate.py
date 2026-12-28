"""Run the same named, fail-closed regression suites locally and in Actions."""
import argparse
from collections import Counter
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
SUITES = {
    'engine': ('engine.test.mjs', 'naming.test.mjs', 'building-pad.test.mjs', 'road-path.test.mjs', 'godot-glb.test.mjs', 'export-modes.test.mjs', 'resolution-policy.test.mjs', 'game-design-r2.test.mjs', 'hex-grid.test.mjs', 'settlement-layout.test.mjs', 'texture-generator.test.mjs', 'biome-pbr.test.mjs', 'world-export.test.mjs', 'water-body.test.mjs', 'change-project.test.mjs'),
    'deployment': ('deployment_security',),
    'local': ('local_game_mount',),
    'browser': ('script_isolation_browser', 'script_permissions_browser', 'naming_browser'),
    'smoke': ('browser_smoke',),
    'integration': ('game_browser',),
}


def require_exact(label, expected, actual):
    missing = Counter(expected) - Counter(actual)
    extra = Counter(actual) - Counter(expected)
    if not expected or missing or extra:
        raise SystemExit(f'{label}: test inventory mismatch. Missing {list(missing)}, unexpected {list(extra)}')


def node_tests(name, expected):
    run = subprocess.run(['node', '--test',
                          '--test-reporter=tap', f'tests/{name}'], cwd=ROOT,
                         stdout=subprocess.PIPE, text=True, encoding='utf-8')
    print(run.stdout, flush=True)
    run.check_returncode()
    require_exact(name, expected, re.findall(r'^ok \d+ - (.+)$', run.stdout, re.M))
    for label, count in [('tests', len(expected)), ('pass', len(expected)), ('fail', 0),
                         ('cancelled', 0), ('skipped', 0), ('todo', 0)]:
        if f'# {label} {count}' not in run.stdout.splitlines():
            raise SystemExit(f'{name}: unexpected TAP summary for {label}')


def ids(suite):
    for item in suite:
        if isinstance(item, unittest.TestSuite):
            yield from ids(item)
        else:
            yield item.id()


def python_tests(name, expected):
    suite = unittest.defaultTestLoader.loadTestsFromName(name)
    require_exact(name, expected, list(ids(suite)))
    result = unittest.TextTestRunner(verbosity=2, failfast=True).run(suite)
    if (not result.wasSuccessful() or result.testsRun != len(expected)
            or result.skipped or result.expectedFailures):
        raise SystemExit(f'{name}: incomplete or failed suite')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('group', nargs='?', default='all', choices=['all', *SUITES])
    selection = parser.parse_args().group
    inventory = json.loads((ROOT / 'tests/required-tests.json').read_text(encoding='utf-8'))
    require_exact('suites', [name for names in SUITES.values() for name in names], list(inventory))
    total = 0
    for group, names in SUITES.items():
        if selection not in ('all', group):
            continue
        if group == 'engine':
            subprocess.run([sys.executable, 'docs/development/quickjs/verify.py'], cwd=ROOT, check=True)
        if group == 'deployment' and os.name == 'nt':
            # Run Linux deployment commands against the same checkout in WSL.
            subprocess.run(['wsl.exe', '--cd', str(ROOT), '--exec', 'python3', '-B',
                            'tests/quality_gate.py', 'deployment'], check=True)
        else:
            for name in names:
                path = ROOT / 'tests' / (name if group == 'engine' else name+'.py')
                if not path.is_file():
                    raise SystemExit(f'Missing suite: {path}')
                (node_tests if group == 'engine' else python_tests)(name, inventory[name])
        total += sum(len(inventory[name]) for name in names)
    print(f'PASS {selection}: {total} required tests', flush=True)


if __name__ == '__main__':
    main()
