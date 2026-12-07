# Third-party notices — HANNES 1.0.0

Build 42.1.0.22. Inventory based on the distributed ZIP, package metadata and source headers; not a legal opinion or a comprehensive provenance audit.

## Bundled runtime code

| Component | Version | License | Included notice |
| --- | --- | --- | --- |
| Three.js | 0.160.0 (revision 160) | MIT | `vendor/three-0.160.0/LICENSE` |

Three.js is copyright © 2010–2023 Three.js authors. The original MIT license and copyright notice are retained with the vendored module. See the included license for the complete terms. The source module identifies itself with SPDX-License-Identifier: MIT. Upstream project: https://github.com/mrdoob/three.js.

## Optional development tools (not bundled)

The npm lockfile declares Playwright 1.62.1 and playwright-core 1.62.1 (Apache-2.0), and optional macOS fsevents 2.3.2 (MIT). Their packages and browser binaries are not included in this ZIP. If a separate distribution bundles them, include the applicable upstream notices and licenses. Python and the user's browser are external prerequisites, not distributed components.

## HANNES code and assets

HANNES is distributed under the MIT license; see the root `LICENSE` file. This applies to the HANNES material that its rights holders are authorized to license. Three.js retains its own original MIT notice. The `private` npm flag prevents accidental npm publication; it is not a product license. The selected public attribution is frankysdevcorner; the publisher must confirm the underlying rights before distribution.

The package includes template and script preview PNGs, a Hannes SVG mascot, and twelve welcome-screen WebP reliefs rendered from the built-in templates. The welcome reliefs are generated locally with illustrative colors and lighting; no external stock images or additional runtime dependencies are used. The optional artwork-generation script uses external Python packages (NumPy, Pillow, SciPy, Numba) at build time only; these packages are not bundled. The publisher should confirm ownership or redistribution rights for these, any copied code, the product name and mascot design, and any assets added to a public demo. The archive alone does not establish their complete provenance. Imported user assets are not automatically licensed for redistribution.
