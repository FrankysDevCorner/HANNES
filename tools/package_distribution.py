"""Build local-user and itch.io ZIPs without modifying the developer tree."""
import argparse
import os
from pathlib import Path
import re
import shutil
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
GUIDES = ('ACADEMY.html', 'PRIVACY.html', 'QUICK-START.md', 'USER-GUIDE.md', 'NODE-EXPORT.md')


def stage(root, target, itch):
    for name in ('index.html', 'LICENSE', 'THIRD-PARTY-NOTICES.md'):
        shutil.copy2(root / name, target / name)
    for name in ('assets', 'src', 'styles', 'vendor', 'tools/task-monitor'):
        shutil.copytree(root / name, target / name)
    (target / 'docs/screenshots').mkdir(parents=True)
    for name in GUIDES + ('screenshots/godot-terrain.webp',):
        shutil.copy2(root / 'docs' / name, target / 'docs' / name)
    if not itch:
        shutil.copy2(root / 'start-hannes.bat', target)
        shutil.copy2(root / 'tools/serve_local.py', target / 'tools/serve_local.py')
    else:
        compact_nodes(target)
        bundle_styles(target)
    for path in sorted(target.rglob('*'), key=lambda p: len(p.parts), reverse=True):
        if path.is_dir() and not any(path.iterdir()):
            path.rmdir()


def compact_nodes(root):
    # Only node-specific leaf directories; shared modules and worker URLs stay put.
    nodes = root / 'src/engine/nodes'
    moves = {}
    for category in sorted(nodes.iterdir()):
        if not category.is_dir() or category.name == 'shared':
            continue
        for folder in sorted(category.iterdir()):
            if not folder.is_dir():
                continue
            children = list(folder.iterdir())
            if not children or not all(p.is_file() and p.suffix == '.js' for p in children):
                continue
            for old in children:
                if 'import.meta' in old.read_text(encoding='utf-8'):
                    raise ValueError(f'Cannot relocate URL-sensitive module: {old}')
                new = category / (folder.name + '--' + old.name)
                if new.exists() or new in moves.values():
                    raise ValueError(f'Path collision: {new}')
                moves[old] = new
    # Rewrite existing relative JS specifiers, including re-exports and literal dynamic imports.
    spec = re.compile(r'''(?P<q>['"])(?P<path>\.{1,2}/[^'"\r\n]+\.js)(?P=q)''')
    for old in sorted((root / 'src').rglob('*.js')):
        new = moves.get(old, old)
        source = old.read_text(encoding='utf-8')
        def rewrite(match):
            dest = (old.parent / match['path']).resolve()
            if not dest.is_file():
                return match[0]
            relocated = moves.get(dest, dest)
            if new == old and relocated == dest:
                return match[0]
            relative = os.path.relpath(relocated, new.parent).replace(os.sep, '/')
            if not relative.startswith('.'):
                relative = './' + relative
            return match['q'] + relative + match['q']
        updated = spec.sub(rewrite, source)
        if new != old or updated != source:
            new.write_text(updated, encoding='utf-8')
    for old in moves:
        old.unlink()
    # Fail closed if a relocated module is still referenced by an old relative path.
    for path in (root / 'src').rglob('*.js'):
        for match in spec.finditer(path.read_text(encoding='utf-8')):
            if (path.parent / match['path']).resolve() in moves:
                raise ValueError(f'Stale module reference: {path}: {match[0]}')


def bundle_styles(root):
    index = root / 'index.html'
    html = index.read_text(encoding='utf-8')
    links = list(re.finditer(r'<link rel="stylesheet" href="([^\"]+\.css)"\s*/?>', html))
    paths = [root / link[1] for link in links]
    start = paths.index(root / 'styles/workspace/workspace-layout.css')
    end = paths.index(root / 'styles/shared/expand-control.css')
    group = paths[start:end]
    if not group or any(html[a.end():b.start()].strip() for a,b in zip(links[start:end-1], links[start+1:end])):
        raise ValueError('Nonconsecutive editor styles')
    css = '\n'.join(path.read_text(encoding='utf-8') for path in group)
    if re.search(r'url\s*\(|@import|@charset', css, re.I):
        raise ValueError('URL-sensitive CSS cannot be bundled')
    (root / 'editor.css').write_text(css, encoding='utf-8')
    index.write_text(html[:links[start].start()] + '<link rel="stylesheet" href="editor.css">' + html[links[end-1].end():], encoding='utf-8')
    for path in group:
        path.unlink()


def build(root, output, itch):
    output = output.resolve()
    with tempfile.TemporaryDirectory() as tmp:
        target = Path(tmp) / 'hannes'
        target.mkdir()
        stage(root.resolve(), target, itch)
        entries = list(target.rglob('*'))
        if itch and len(entries) > 1000:
            raise ValueError(f'itch.io limit exceeded: {len(entries)}')
        output.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as archive:
            for path in sorted(entries):
                if path.is_file():
                    archive.write(path, path.relative_to(target).as_posix())
        with zipfile.ZipFile(output) as archive:
            if archive.testzip() is not None:
                raise ValueError('ZIP integrity failure')
        print(f'{output.name}: {sum(p.is_file() for p in entries)} files, {len(entries)} expanded entries')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('kind', choices=['user', 'itch'])
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    build(ROOT, args.output, args.kind == 'itch')
