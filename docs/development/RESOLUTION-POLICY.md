# Terrain resolution policy

Technical reference for HANNES 1.5.6.

## Contract

- Generators determine their own native raster size, using the project default
  when newly inserted.
- Hybrid generators (Math Expression, Field Painter, Spline, Image Guided
  Terrain, Ridged Mountains, Fault Lines and custom Script Nodes) inherit a
  connected grid unless **Resolution source → Custom** is explicitly selected.
  Without a connected reference, the configured resolution is used.
- Pointwise processing of equally ranked terrain or mask inputs uses the grid
  with the larger sample count, with a deterministic first-port tie rule.
- Auxiliary masks, vectors and distribution materials are temporarily sampled
  to the primary terrain/material grid. The original source and other graph
  branches remain untouched. Scalar and vector interpolation use the shared
  vertex domain; the original explicit Resample interpolation is retained.
- Terrain Output (Simple), Terrain Output (Terrain) and Terrain Output
  (Material) can select a target terrain width or retain the incoming grid.
  Aspect ratios are retained. The final field is resampled; the target does
  not implicitly regenerate upstream generators.
- Mask Painter may generate a separate mask grid. Building Pad, Road / Path
  and River Path can expose a differently sized mask without changing their
  resulting terrain. Their internal deformation still uses the original
  terrain grid; the mask output is resampled afterwards.
- Map images (albedo, normal, bump, roughness) are independent. Material
  distribution weights resize with their associated terrain/distribution.
  PBR Merge uses each channel's largest source texture grid, not the mask grid.
- Terrain Composer, World and Seamless Terrain keep their explicit structural
  tile/grid contracts. Spherical generation retains its existing aspect ratio.
  Resample remains the explicit raster-size boundary; unsupported custom
  boundaries fall back to Existing rather than claiming native regeneration.
- Older format-3 projects without the added options retain the previous
  connected/standalone behavior. Mixed-size connections that previously failed
  can now evaluate. Existing PBR merges with differently sized maps/masks now
  preserve texture detail instead of adopting the mask size.

## Evaluated port readouts

The graph shows measured raster dimensions at input and output ports. Terrain Output nodes additionally show the final terrain size. Inputs represent the incoming field; outputs represent the produced field. Independent PBR maps display mixed sizes and a detailed tooltip. Group interfaces map to their nested instance ports.

The readouts reuse existing worker evaluation profiles and do not schedule extra terrain computations. They contain dimensions only; no raster buffers are retained for labels. Unavailable or unevaluated ports stay blank. Main evaluation takes precedence over local preview data, including nested groups. Script resolution measurements are kept separate from performance timing.

