"""Verify the shipped QuickJS assets and reproduce the bundle outside the checkout."""
import hashlib
from pathlib import Path
import shutil
import subprocess
import tempfile

SOURCE = Path(__file__).resolve().parent
VENDOR = SOURCE.parents[2] / 'vendor' / 'quickjs'
RUNTIME = '832c30b9a9ccf413975905a395185a0bfa5b9ff5ba032faecc849e1082795f46'
NOTICES = '446a69ae534aa8612d8b16d3bfc670c5a5050597dca3ce9820441a60d5d04fbb'
WASM = '105c3bed22d457e43e3d1c3c1c6959fda62a8fe06f0fc8a985303c3a2be72232'
INPUTS = {
    'runtime.js': '9bcf7e5ba153a6f910f8ec5da1ecf86894ccea93e2c5e82e14d8ba276efba6d0',
    'package.json': '91e3a4aa29b1be45179acd9829ae6da96d4b6f502cf0f4709127c742f5f08783',
    'package-lock.json': 'a7acd6cb94d250833ca3d1e240de705d8402a2254e64fa011e1dd22c69fa0c6a',
}


def verify(path, expected):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != expected:
        raise SystemExit(f'SHA-256 mismatch: {path} (got {digest})')
    print(f'{digest}  {path.name}', flush=True)


def main():
    if {p.name for p in VENDOR.iterdir()} != {'runtime.js','LICENSE'}:
        raise SystemExit('Unexpected or missing QuickJS runtime files')
    verify(VENDOR/'runtime.js', RUNTIME)
    verify(VENDOR/'LICENSE', NOTICES)
    with tempfile.TemporaryDirectory(prefix='hannes-quickjs-') as tmp:
        build = Path(tmp)
        for name, digest in INPUTS.items():
            shutil.copyfile(SOURCE/name, build/name)
            verify(build/name, digest)
        npm = shutil.which('npm')
        if not npm:
            raise SystemExit('npm is required to reproduce QuickJS')
        subprocess.run([npm, 'ci', '--ignore-scripts', '--no-audit', '--no-fund',
                        '--include=optional'], cwd=build, check=True)
        dependency = build/'node_modules/@jitl/quickjs-wasmfile-release-sync'
        verify(dependency/'LICENSE', NOTICES)
        shutil.copyfile(dependency/'dist/emscripten-module.wasm', build/'quickjs.wasm')
        verify(build/'quickjs.wasm', WASM)
        subprocess.run(['node', '-e', """
            require('esbuild').buildSync({
              entryPoints:['runtime.js'], outfile:'rebuilt.js', bundle:true,
              platform:'browser',format:'esm',minify:true,loader:{'.wasm':'binary'}
            })
        """], cwd=build, check=True)
        verify(build/'rebuilt.js', RUNTIME)
        if (build/'rebuilt.js').read_bytes() != (VENDOR/'runtime.js').read_bytes():
            raise SystemExit('Rebuilt QuickJS bundle differs from shipped file')
        print('QuickJS verified, byte-identical rebuild.')


if __name__ == '__main__':
    main()
