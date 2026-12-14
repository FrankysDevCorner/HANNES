# QuickJS provenance and reproducible verification

The files called runtime.js have different jobs. Both are required.

| Path from the project root | Role | Bytes |
| --- | --- | ---: |
| docs/development/quickjs/runtime.js | Source entry point for esbuild. Imports the npm packages and the temporary quickjs.wasm file. Exports Scope and createEngine. | 445 |
| vendor/quickjs/runtime.js | Generated, minified browser ES module. Includes the adapter, runtime bindings and embedded WebAssembly binary. Imported by src/engine/script/script-heightmap-worker.js. | 724945 |

The entry point has unresolved package imports in a bare browser checkout. Its relative WASM import is resolved in a temporary build directory. It cannot replace the bundle. Removing it would remove the reviewed build input. The application does not import developer documentation and does not request a separate WASM file. User packages need the vendor module and its license only. No duplicate was removed.

## Sources

- [quickjs-emscripten](https://github.com/justjake/quickjs-emscripten) version 0.32.0 supplies quickjs-emscripten-core, @jitl/quickjs-wasmfile-release-sync and the locked @jitl/quickjs-ffi-types dependency. The current variant is synchronous, optimized for release and distributed upstream with a separate WASM file. The R2 singlefile recipe is historical.
- The [variant metadata](https://www.npmjs.com/package/@jitl/quickjs-wasmfile-release-sync/v/0.32.0) identifies [Bellard QuickJS 2025-09-13+f1139494](https://github.com/bellard/quickjs/commit/f1139494d18a2053630c5ed3384a42bb70db3c53). The engine and adapter use the MIT license. Both notices ship in vendor/quickjs/LICENSE and are referenced in THIRD-PARTY-NOTICES.md.
- [esbuild](https://github.com/evanw/esbuild) 0.25.12 is the build tool. The npm lockfile pins resolved tarballs, their integrity strings and the platform packages. No version range is used for direct dependencies.

## Run from the repository root

    python -B docs/development/quickjs/verify.py

Python 3.12, Node.js 22.16 or 24, and npm are required. The first run needs access to npm or a populated package cache. Offline operation of the application does not require these tools. For an offline verification with a populated cache set npm_config_offline=true.

The verifier rejects an unexpected vendor file set or changed input and license bytes. It copies only the entry point, package.json and package-lock.json into a temporary directory, runs npm ci with lifecycle scripts disabled and optional platform binaries included, and checks the package license and WASM binary. The binary comes from node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm. The temporary copy is called quickjs.wasm. esbuild bundles for the browser as minified ESM with the binary loader for .wasm, using its default target. No sourcemap, CDN, production dependency install or in-place write is needed. The resulting rebuilt.js must match both the reviewed SHA-256 and the shipped bytes. All pins are in verify.py. Git attributes protect the hashed files against line-ending conversion.

| Artifact | SHA-256 |
| --- | --- |
| Source entry | 9bcf7e5ba153a6f910f8ec5da1ecf86894ccea93e2c5e82e14d8ba276efba6d0 |
| Upstream WASM | 105c3bed22d457e43e3d1c3c1c6959fda62a8fe06f0fc8a985303c3a2be72232 |
| Vendor module | 832c30b9a9ccf413975905a395185a0bfa5b9ff5ba032faecc849e1082795f46 |
| Combined license | 446a69ae534aa8612d8b16d3bfc670c5a5050597dca3ce9820441a60d5d04fbb |

This reproduces the JS bundle from the locked upstream binary. It does not rebuild QuickJS C sources with Emscripten or attest to the publisher's build environment. The checks run at review and test time. They do not authenticate files after deployment. Review changes to dependencies, verifier, license and workflow together. Never refresh pins automatically in response to a mismatch. For an intentional upgrade first verify the new release provenance and license, rebuild in a separate directory, compare upstream artifacts, update all reviewed pins and rerun the entire gate.
