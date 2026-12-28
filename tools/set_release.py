"""Show the Studio release consistently wherever it is written.

    python tools/set_release.py 1.9.5 42.1.0.57
    python tools/set_release.py --check

src/shared/release-info.js holds the values. The files below repeat them
because they are shown before, or without, any script. The changelog entry is
yours to write; --check reports it when it is missing.
"""
import argparse
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
INFO = 'src/shared/release-info.js'
WITH_BUILD = ('index.html', 'src/editor/graph/panel/graph.html', 'docs/ACADEMY.html')
VERSION_ONLY = ('README.md', 'docs/PRIVACY.html', 'docs/QUICK-START.md', 'docs/NODE-EXPORT.md',
                'docs/development/ARCHITECTURE.md')
# Only the title: the text below it lists the versions whose projects still open.
TITLE_ONLY = ('docs/USER-GUIDE.md',)


def read(path):
    return (ROOT / path).read_bytes().decode('utf-8')


def current():
    text = read(INFO)
    return tuple(re.search(rf"{key}: '([^']+)'", text)[1] for key in ('version', 'build'))


def exact(value):
    # 1.9.4 must not match inside 11.9.4 or 1.9.40.
    return re.compile(rf'(?<![\d.]){re.escape(value)}(?!\.?\d)')


def problems():
    version, build = current()
    found = [f'{path}: version {version} is missing' for path in WITH_BUILD + VERSION_ONLY + TITLE_ONLY
             if not exact(version).search(read(path).split('\n')[0] if path in TITLE_ONLY else read(path))]
    found += [f'{path}: build {build} is missing' for path in WITH_BUILD if not exact(build).search(read(path))]
    heading = re.search(r'^## \[([^\]]+)\].*$', read('docs/CHANGELOG.md'), re.M)
    if not heading or heading[1] != version or not exact(build).search(heading[0]):
        found.append(f'docs/CHANGELOG.md: the first entry must be {version}, Build {build}')
    return found


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('version', nargs='?')
    parser.add_argument('build', nargs='?')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    if not args.check:
        if not re.fullmatch(r'\d+\.\d+\.\d+', args.version or '') or not re.fullmatch(r'\d+(\.\d+){3}', args.build or ''):
            parser.error('give a version such as 1.9.5 and a build such as 42.1.0.57')
        old = current()
        for path in (INFO, *WITH_BUILD, *VERSION_ONLY, *TITLE_ONLY):
            text = read(path)
            count = 1 if path in TITLE_ONLY else 0
            updated = exact(old[1]).sub(args.build, exact(old[0]).sub(args.version, text, count=count))
            if updated != text:
                (ROOT / path).write_bytes(updated.encode('utf-8'))
                print(f'updated {path}')
    found = problems()
    print('\n'.join(found) or 'Release {}, Build {} is consistent'.format(*current()))
    raise SystemExit(1 if args.check and found else 0)


if __name__ == '__main__':
    main()
