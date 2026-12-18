# Game Worlds – private review R3: finer materials

Base: HANNES 1.8.0 Game Worlds R2. Not a release.

The six Game Worlds have twice the previously authored UV density (14–18 rather than 7–9), in both Material and Biome Studio recipes. Scaling alone made the repeated patterns more conspicuous in overview renders. The six original periodic surfaces were therefore regenerated with the existing deterministic Texture Generator, reducing large-scale color variation and increasing fine detail. These are template content changes only; no new nodes, UV algorithms, engine or editor functionality. The other 87 templates are unchanged.

The new surfaces use the original seeds and base colors. They are generated at 512², box-filtered to 256² and embedded as WebP (albedo quality 92, normal and roughness lossless).

```json
{
  "turf": {
    "type": "grass",
    "seed": 42,
    "color": "#65704d",
    "variation": 0.22,
    "detail": 0.98,
    "scale": 1.5
  },
  "granite": {
    "type": "rock",
    "seed": 58,
    "color": "#787970",
    "variation": 0.27,
    "detail": 0.58,
    "scale": 1.5
  },
  "sand": {
    "type": "sand",
    "seed": 85,
    "color": "#c7ae83",
    "variation": 0.18,
    "detail": 0.18,
    "scale": 1.5
  },
  "earth": {
    "type": "rock",
    "seed": 152,
    "color": "#88735a",
    "variation": 0.2,
    "detail": 0.22,
    "scale": 1.5
  },
  "sandstone": {
    "type": "rock",
    "seed": 93,
    "color": "#b18052",
    "variation": 0.27,
    "detail": 0.45,
    "scale": 1.5
  },
  "snow": {
    "type": "snow",
    "seed": 82,
    "color": "#dce4e7",
    "variation": 0.35,
    "detail": 0.6,
    "scale": 1.2
  }
}
```

All six thumbnails have been regenerated using the actual HANNES PBR viewer. Repeating patterns are less pronounced in the overview, not mathematically eliminated. The finer surface details may look smoother when viewed at a distance or in a resolution-limited baked preview.

Verification:
- Game Worlds regression passed at 256, 512 and 1024 (including PBR maps, scale limits and template size).
- At 256 all six heightfields and explicit material weight arrays match R2 exactly, as do the material elevation stops. All remaining 87 template objects match R2.
- User/itch distribution staging passed, 936 expanded itch entries.
- Targeted Chromium Game Worlds library and textured GLB smoke test passed, including six 4×4 chunked GLBs with albedo, normal and roughness images.
- No full quality-gate rerun, practical Godot test or publication.
