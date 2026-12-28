"""Check JavaScript names and types with TypeScript. Nothing is compiled.

Every file under src/ is checked for undefined names and missing imports or
exports. Files that start with // @ts-check must have no type errors at all.
Uses npx, or the compiler named by HANNES_TSC.
"""
import os
from pathlib import Path
import re
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
TYPESCRIPT = 'typescript@5.9.3'
# Unknown name, unknown module, missing export, missing default export.
ALWAYS = {'TS2304', 'TS2305', 'TS2307', 'TS2552', 'TS2613', 'TS2614', 'TS2724', 'TS18004'}


def main():
    compiler = os.environ.get('HANNES_TSC')
    npx = shutil.which('npx')
    if not compiler and not npx:
        raise SystemExit('Install Node.js with npm, or set HANNES_TSC.')
    command = [compiler] if compiler else [npx, '--yes', '--package', TYPESCRIPT, 'tsc']
    run = subprocess.run([*command, '-p', 'jsconfig.json', '--pretty', 'false'], cwd=ROOT,
                         stdout=subprocess.PIPE, text=True, encoding='utf-8')
    pattern = re.compile(r'^(.+?)\(\d+,\d+\): error (TS\d+): ')
    found = [(match, line) for line in run.stdout.splitlines() if (match := pattern.match(line))]
    # Exit status 1 or 2 means "errors reported"; no parsed errors means it did not run.
    if run.returncode and not found:
        raise SystemExit(run.stdout or 'TypeScript did not run.')
    sources = sorted((ROOT / 'src').rglob('*.js'))
    strict = {path.relative_to(ROOT).as_posix() for path in sources
              if path.read_text(encoding='utf-8').startswith('// @ts-check')}
    failures = [line for match, line in found
                if match[1].startswith('src/') and (match[1] in strict or match[2] in ALWAYS)]
    print('\n'.join(failures))
    if failures:
        raise SystemExit(f'{len(failures)} type check errors')
    print(f'PASS types: {len(sources)} files checked for undefined names, {len(strict)} fully typed')


if __name__ == '__main__':
    main()
