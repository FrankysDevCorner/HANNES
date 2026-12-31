# HANNES

**HANNES Studio 1.10.1 · Stable**

Start with the [Quick Start](docs/QUICK-START.md). For local play, install [HANNES Game 0.88.0](https://github.com/FrankysDevCorner/HANNES-Game/releases) and follow [Starting Play World](docs/USER-GUIDE.md#starting-play-world). See the [change summary](docs/CHANGELOG.md).

> **Project compatibility** — HANNES 1.10.1 uses project format 3 for JSON files, portable ZIPs and recovery. Keep earlier files and their original application version. Projects from 1.4.1 and earlier cannot be opened in 1.10.1. See the [User Guide](docs/USER-GUIDE.md) for saving, recovery and backups.

**Heightmap Advanced Node Network Editing System**

<p align="center">
  <strong>Easy to learn. Powerful by design.</strong>
</p>

<p align="center">
  <a href="https://hannes-demo.frankysdevcorner.workers.dev/"><strong>▶ Launch Live Demo</strong></a>
</p>

**Create. Learn. Explore.**

HANNES is a free, open-source procedural terrain studio designed with game development in mind. Create landscapes, shape heightmaps, compose materials and export terrain assets for your next project. Build visually in your browser and explore the algorithms behind your terrain at your own pace.

You don't need to understand the mathematics to get started. But if you're curious, HANNES helps you discover it.

Local-first, with no required account, cloud service or integrated telemetry. Optional startup update checks contact GitHub and can be disabled in Settings → App → Updates.


[![HANNES welcome screen — Create without boundaries](docs/screenshots/welcome.webp)](https://hannes-demo.frankysdevcorner.workers.dev/)

## Inside HANNES

### Node Editor & 3D View

Build procedural landscapes by connecting nodes in a visual graph. Explore terrain generators, combine heightmaps and inspect the resulting surface in an interactive 3D view. Hex Grid Generator creates regular hexagonal terrain and cell masks. Settlement Layout generates editable plans with building footprints, roads and a plaza, using optional placement masks. Five starter templates illustrate these workflows.

![HANNES node editor showing a terrain composition graph and 3D view](docs/screenshots/node-editor.webp)

### Game Worlds

Start with six editable, textured landscapes for game development, from beginner-friendly hills to more advanced terrain compositions. Explore them in the **Game Worlds** category of the Library, alongside 87 other examples and workshops. The supplied templates use balanced default relief and remain fully editable.

### Material Studio

Create layered terrain materials, manage PBR texture sets and preview surface properties in an interactive workspace. Save material setups and reuse assets from your library. Import, export and remove assets through a consistent list-based Library interface.

![Material Studio with PBR texture channels and illuminated material preview](docs/screenshots/material-studio.webp)

### HANNES Academy

Learn at your own pace with guided lessons, practical templates and step-by-step instructions, from your first terrain to more advanced workflows. Behind the Algorithms introduces the principles of heightmaps, Voronoi, Perlin noise, fractal noise, erosion and vector fields through practical experiments and historical context.

![HANNES Academy showing the Your First Terrain lesson](docs/screenshots/academy.webp)

[**Try HANNES in your browser**](https://hannes-demo.frankysdevcorner.workers.dev/)

## Open Source Meets Open Source

**Create in HANNES. Build in Godot.**

Great tools can complement each other. HANNES embraces the open-source ecosystem with dedicated export support for the Godot Engine.

Create your terrain in HANNES, export a Godot-ready GLB file, and drag it into your Godot project. Start building your world.

Terrain geometry, embedded textures, materials, and optional static collision — all through the open glTF 2.0 standard. Export a single mesh or a 2 × 2, 4 × 4, 8 × 8 or 16 × 16 chunk grid in one GLB. Godot can cull and generate LODs for the chunks independently; performance depends on the scene and hardware.

No additional plugins. No external conversion tools. No proprietary formats.

Two independent open-source projects, one simple creative workflow.

**From procedural terrain to playable worlds.**

![HANNES terrain instantiated in the Godot 4.7.2 editor](docs/screenshots/godot-terrain.webp)

*Actual import and scene placement in Godot 4.7.2 stable. Runtime collision testing is pending.* See [Export for Godot](docs/NODE-EXPORT.md#export-for-godot).

## HANNES Terrain Toolkit for Godot

**Turn your terrain into a playable world.**

A free, open-source Godot addon that simplifies:

- Terrain import (GLB)
- Terrain resizing and height adjustment
- Automatic collision generation
- Automatic and manual spawn point placement
- First-person playtesting

Designed for HANNES Terrain Studio and compatible terrain exports from other tools. Generated scenes remain playable without the addon.

[Download HANNES Terrain Toolkit for Godot](https://github.com/FrankysDevCorner/HANNES-Godot-Toolkit)

![HANNES Terrain Toolkit for Godot](docs/screenshots/terraintoolkit.png)

## Terrain showcase

A selection of calculated terrain previews from the built-in templates. Open the live demo to explore and edit them yourself.

| Emerald Valley | The Great Divide | Frozen Wasteland |
| :---: | :---: | :---: |
| ![Emerald Valley terrain preview](assets/template-thumbnails/hannes-starter-emerald-valley.png) | ![The Great Divide terrain preview](assets/template-thumbnails/hannes-starter-great-divide.png) | ![Frozen Wasteland terrain preview](assets/template-thumbnails/hannes-starter-frozen-wasteland.png) |
| **The Ancient Earth** | **Continental Crossroads** | **Silver Tides** |
| ![The Ancient Earth terrain preview](assets/template-thumbnails/hannes-starter-ancient-earth.png) | ![Continental Crossroads terrain preview](assets/template-thumbnails/hannes-starter-continental-crossroads.png) | ![Silver Tides terrain preview](assets/template-thumbnails/hannes-starter-silver-tides.png) |

## Project status

Version: **1.10.1 Stable** (Playable Worlds). The [public demo](https://hannes-demo.frankysdevcorner.workers.dev/) is available for exploration.

## HANNES Game

[HANNES Game](https://github.com/FrankysDevCorner/HANNES-Game) is our optional open-source Godot companion. Play your terrain in the browser, customize vegetation, assets, lighting, audio and game modes, and export an independent Godot project. Download Game separately for local use. It includes six original low-poly asset packs and matching example worlds. You can also import your own static GLBs.

## Getting started locally

Extract the application and keep its directory structure intact. Python 3 is required only if you use the included local-server instructions.

With Game R45 or newer, the Play World header offers Save Game World and Project → Open Game World opens a saved `.hannesworld` without evaluating the Node Graph. Studio and Game remain independent source projects. Game is an optional Studio module, not a sibling installation.

1. Extract the Studio User ZIP (or Developer ZIP).
2. Extract the Game ZIP **into the extracted HANNES-Studio directory**. It contains the top-level `game/` folder:

```text
HANNES-Studio/
  start-hannes.bat
  src/
  game/                    optional Game module
    project.godot
    web-runtime/
      runtime.json
      index.html
```

**Windows:** Double-click Studio's `start-hannes.bat`. Stop an old local server first.

**Linux and macOS:** From the Studio directory run `python3 tools/serve_local.py --port 8000` (Python 3.9+).

Open http://localhost:8000 and choose **Enter Editor**. Studio detects the compatible Game module at startup and when the window regains focus. Without it, Game-only nodes and Play World controls stay hidden. The launcher exposes only allowlisted Web runtime files at `/game/`, never the Game source project. No Game binary is shipped in Studio. An explicit developer override remains supported by `--game-root`.

In **Project → HANNES Settings → Game**, use **Enable HANNES Game** to control the Game-only creation catalog and Play World for this project. World Settings (name, physical size, mesh layout, optional horizontal water and automatic trees) are in the same tab, and are included in project saves. The switch is disabled if the runtime is not installed; it is enabled by default when Game is installed. Existing nodes and authored data are never removed. Generic terrain tools (Building Pad, Bridge Anchors, etc.) remain available.

Studio manages terrain and placement metadata. Game selects models, vegetation, atmosphere, audio and objectives. The standalone Godot export runs independently of both applications. Keep backups of project files created with older private preview formats.

Use **Project → Save Project** and **Open Project** for all editable Studio projects. Save automatically includes referenced Library assets when needed; older portable ZIPs remain readable. Saved `.hannesworld` files are separate Game worlds, opened with **Open Game World…**.

See the [integration contract](docs/WEB-RUNTIME.md).

## Create and explore

- Build terrain with procedural generators, filters and simulations.
- Carve river channels, shape roads and prepare building sites directly in the 3D view with Game Design nodes and optional material masks.
- Start with the Terrain Wizard or explore built-in templates and edit their node graphs.
- Discover contextual parameter guidance and compatible node suggestions.
- Create custom algorithms with Script Nodes and reusable node groups.
- Compose surface materials and PBR layers in Material Studio.
- Inspect terrain in 3D and with dedicated analysis panels.
- Save editable projects and export heightmaps, materials and typed node outputs.
- Export static terrain meshes directly for Godot as GLB, with optional chunking, embedded materials and optional collision.

## Learn HANNES

Start with the [Quick Start](docs/QUICK-START.md) and [User Guide](docs/USER-GUIDE.md). The integrated Academy and Node Handbook provide Getting Started lessons, procedural-generation fundamentals, terrain workshops and node reference information. The [offline Academy](docs/ACADEMY.html) also works directly from the extracted folder.

See [Node Export](docs/NODE-EXPORT.md) and [Privacy](docs/PRIVACY.html) for details. Keep backups of browser-local assets and projects. Only approve scripts from trusted sources. Script Nodes run inside a restricted QuickJS-WASM runtime; worker isolation alone is not a security sandbox.

## Development

HANNES uses JavaScript ES modules and bundled Three.js. No build step is required. See the [architecture](docs/development/ARCHITECTURE.md), [contribution guide](docs/CONTRIBUTING.md), [tests](tests/README.md) and [changelog](docs/CHANGELOG.md).

## License

MIT — Copyright (c) 2026 frankysdevcorner. See [LICENSE](LICENSE) and [Third-party notices](THIRD-PARTY-NOTICES.md).
