# Game Worlds – private review R4: anti-tiling

Base: HANNES 1.8.0 Game Worlds R3. Not a release.

## Changes

- Reuse the existing seamless, deterministic texture-offset blending (`textureVariation`), now also editable in Biome Studio, including the uncovered base surface. The per-layer setting survives project and setup saves, PBR assignment/replacement and graph evaluation.
- Optional `macroVariation` in both studios: smooth terrain-space brightness changes at two fixed low frequencies, independently of the detail texture's UV scale. The field is periodic over the terrain domain, so it does not add a seam at the domain boundary. It affects albedo only; material masks, height, normal/roughness/metallic maps and their sampling rules remain independent of macro brightness.
- Shared implementation across CPU terrain bake, surface previews, material color export and GLB material baking. The GPU splat shader uses the same broad field, approximating the CPU sRGB adjustment in linear color space. Existing triplanar projection is still preview-specific, not exported as a live GLB shader.
- Both parameters are optional and default to zero in existing projects. The six Game Worlds explicitly use Texture Variation 60% and Macro Variation 50%. Their R3 texture scales, asset images, heightfields, material weights and elevation thresholds are unchanged. The other 87 template recipes are unchanged.
- Batch image decode completion before refreshing a textured 3D preview, avoiding repeated expensive partial material bakes as individual channels decode.
- Refresh the six actual PBR viewer thumbnails. No new nodes or dependencies.

## Verification

- Engine quality gate passed all 194 required tests, including the byte-identical QuickJS rebuild and two new material regressions. The final strengthened material regression was rerun successfully after the gate.
- All 93 templates remain within normalized range 0–0.5 at 256 authoring resolution; the six Game Worlds evaluated at 256, 512 and 1024. Direct comparison with R3 confirms exact height and explicit weight arrays and unchanged material elevation stops at 256.
- User/itch distribution staging passed (936 expanded itch entries).
- All six Game Worlds were inspected in the PBR overview. Texture repetitions are substantially less noticeable, but not mathematically eliminated for every texture.
- Variable texture sampling takes more computation than plain tiling, particularly in CPU-baked high-resolution exports. No new GPU runtime shader is embedded in the GLB. Macro strength and tile variation may be reduced or disabled individually. Practical close-range Godot testing and high-resolution performance measurement are not performed.
- Three targeted Chromium smoke cases passed: Biome Studio PBR setup/variation save and reload, Material Studio layer workflow with both editable values, and Game Worlds library with planar/triplanar GPU shader compilation plus six textured 4×4 GLBs. Full browser smoke/deployment suites not rerun in this private iteration.
