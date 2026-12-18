# Game Worlds – private review R1

Base: HANNES 1.8.0 UX Consistency R3. Not a release.

- Add six world templates (two per level), keep all 87 original templates and categories.
- Game Worlds is selected on first Library initialization; existing Academy/Handbook direct links reset the filter.
- Each recipe uses only existing nodes, embeds its material images, and has a Simple Terrain Output. No asset-library preparation or network is required.
- The existing project terrain-resolution policy remains unchanged. Suggested authoring: 256 or 512 for initial exploration, then 1024 or 2048 for detailed terrain and choose export size/amplitude for the target game. GLB mesh geometry retains its existing cap.
- New maps were created by HANNES's own deterministic `generateTexture` using the settings below at 512²; downsampled to 256² using a box filter and embedded as WebP (albedo quality 92, normal and roughness lossless). Normal maps use the existing generator's OpenGL convention. Dielectric materials use a metallic factor of zero. No external texture sources.
- Thumbnails are crops of actual HANNES PBR viewer captures at 512², not external imagery.
- Water, vegetation, gameplay, physical scale, routes and walking slopes are left to game-engine authoring and practical review. No Godot playtest or release approval claimed.

## Original generator settings

```json
{
  "turf": {
    "type": "grass",
    "seed": 42,
    "color": "#65704d",
    "variation": 0.65,
    "detail": 0.72
  },
  "granite": {
    "type": "rock",
    "seed": 58,
    "color": "#787970",
    "variation": 0.55,
    "detail": 0.64
  },
  "sand": {
    "type": "sand",
    "seed": 85,
    "color": "#c7ae83",
    "variation": 0.55,
    "detail": 0.36
  },
  "earth": {
    "type": "rock",
    "seed": 152,
    "color": "#88735a",
    "variation": 0.55,
    "detail": 0.28
  },
  "sandstone": {
    "type": "rock",
    "seed": 93,
    "color": "#b18052",
    "variation": 0.65,
    "detail": 0.5
  },
  "snow": {
    "type": "snow",
    "seed": 82,
    "color": "#dce4e7",
    "variation": 0.43,
    "detail": 0.6
  }
}
```

## Verification

- Engine quality gate: 191 required tests passed, including original QuickJS rebuild verification (the island seed was subsequently refined and the new 18-case terrain regression was rerun successfully).
- Browser: new focused smoke test passed on final recipes, including all filters, original templates, direct insertion, and six material-bearing 4×4 GLBs with three image channels each.
- Both user and itch distribution staging tests passed; the itch package remained within its entry budget. No distributions published.
- The six maps were inspected in the actual 3D viewer. Practical Godot traversal and playtesting, high-resolution performance and final artistic acceptance remain to be done.
