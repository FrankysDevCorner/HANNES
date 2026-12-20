# HANNES

> **Project compatibility** — HANNES 1.9.3 uses project format 3 for JSON files, portable ZIPs and recovery. Keep earlier files and their original application version. Projects from 1.4.1 and earlier cannot be opened in 1.9.3. See the [User Guide](docs/USER-GUIDE.md) for saving, recovery and backups.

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

Version: **1.9.3 Stable** (Performance & Responsiveness). The [public demo](https://hannes-demo.frankysdevcorner.workers.dev/) is available for exploration.

## Getting started locally

Extract the application and keep its directory structure intact. Python 3 is required only if you use the included local-server instructions.

**Windows:** Double-click `start-hannes.bat`, or run `python -m http.server 8000 --bind 127.0.0.1` from the project directory.

**Linux and macOS:** Open a terminal in the project directory (containing `index.html`) and run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

On all platforms, open http://localhost:8000 in a modern desktop browser with WebGL enabled and choose **Enter Editor**. Keep the terminal open; press Ctrl+C to stop the server. An existing static web server works as well. No npm installation is required for normal use. Do not open the editor directly via `file://`. See the [Quick Start](docs/QUICK-START.md) for details.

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
