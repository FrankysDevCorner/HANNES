# Third-party notices — HANNES

Inventory based on the distributed ZIP and source headers; not a legal opinion or a comprehensive provenance audit.

## Bundled runtime code

| Component | Version | License | Included notice |
| --- | --- | --- | --- |
| Three.js | 0.160.0 (revision 160) | MIT | `vendor/three-0.160.0/LICENSE` |
| QuickJS via quickjs-emscripten | 0.32.0 | MIT | `vendor/quickjs/LICENSE` |

Three.js is copyright © 2010–2023 Three.js authors. The original MIT license and copyright notice are retained with the vendored module. See the included license for the complete terms. The source module identifies itself with SPDX-License-Identifier: MIT. Upstream project: https://github.com/mrdoob/three.js.

## Optional development tools (not bundled)

Python and the user’s browser are external prerequisites, not distributed components. Node.js is an external prerequisite for the regression tests. Playwright is an optional external development dependency for browser smoke tests. No npm lockfile, Playwright packages or browser binaries are bundled in this distribution.

## HANNES code and assets

HANNES is distributed under the MIT license; see the root `LICENSE` file. This applies to the HANNES material that its rights holders are authorized to license. Three.js retains its own original MIT notice. The selected public attribution is frankysdevcorner; the publisher must confirm the underlying rights before distribution.

The package includes template and script preview PNGs, a Hannes SVG mascot, and twelve welcome-screen WebP reliefs rendered from the built-in templates. The welcome reliefs are generated locally with illustrative colors and lighting; no external stock images or additional runtime dependencies are used. The optional artwork-generation script uses external Python packages (NumPy, Pillow, SciPy, Numba) at build time only; these packages are not bundled. The publisher should confirm ownership or redistribution rights for these, any copied code, the product name and mascot design, and any assets added to a public demo. The archive alone does not establish their complete provenance. Imported user assets are not automatically licensed for redistribution.

## QuickJS for Script Nodes

The locally bundled vendor/quickjs/runtime.js uses quickjs-emscripten-core and @jitl/quickjs-wasmfile-release-sync 0.32.0, including QuickJS 2025-09-13+f1139494. The MIT notices for both projects are in [vendor/quickjs/LICENSE](vendor/quickjs/LICENSE).

- https://github.com/justjake/quickjs-emscripten
- https://github.com/bellard/quickjs

## Optional external HANNES Game integration (R10 Developer)

Studio does not distribute the Godot runtime. The independently installed HANNES Game Developer package contains the Godot Engine 4.8 stable single-threaded Web runtime (MIT), original Game code (MIT) and upstream license and copyright notices in its `web-runtime/licenses/` directory. Studio's local launcher serves only the separately installed runtime artifacts. No external asset or analytics services are used by the integration.
