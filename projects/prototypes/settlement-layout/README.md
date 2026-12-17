# Settlement Layout — R1 prototype

1. Start HANNES and open `HANNES-Settlement-Layout-Example.json` using Project → Open.
2. Select **Settlement Layout**. Change Layout (Organic / Regular), Seed, Settlement size, Building density, Building size or Road width.
3. The last three nodes are only a preview: the Plan Preview (2D) node shows streets and plaza in dark gray and buildings in light gray. The 3D View renders those mask values as relief, not real buildings; use its Height slider to reduce the exaggeration. You can remove these and connect the four masks to any ordinary heightmap/mask consumers. The layout node's own small preview displays the building mask.
4. To position the settlement, connect a Shape Generator or Mask Painter to **Area Mask** (white is eligible). To keep water, slopes or restricted areas clear, connect a mask to **Exclusion Mask** (white is forbidden).
5. **Mask resolution** applies to all four generated masks. Input keeps the reference terrain grid. Select an independent width if useful.

**Building Mask** identifies whole rasterized footprints. **Road Mask** identifies streets. **Plaza Mask** identifies the central square. **Settlement Mask** includes the entire permitted settlement envelope, including green spaces. All are binary masks; buildings, streets and plaza are mutually exclusive.

Building and road sizes are percentages of the settlement diameter. The default center is the middle of the terrain, or the center of the Area Mask bounding box. The input heightmap provides the reference grid; altitude and slope are not evaluated automatically. Use masks to prevent development on unsuitable terrain. Mask restrictions can clip or disconnect roads and plazas. Low resolution can hide very small lots and streets. R1 creates no meshes, navigation, terrain modifications or buildings.

The PNG is a color-coded rendering of the actual four masks generated at 600 × 600, not a screenshot or a separate algorithm.

This example records the R1 design of the Settlement Layout node, included in HANNES 1.7.0.
