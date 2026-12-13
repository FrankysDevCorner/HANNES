# HANNES

**Heightmap Advanced Node Network Editing System**

<p align="center">
  <strong>Easy to learn. Powerful by design.</strong>
</p>

<p align="center">
  <a href="https://hannes-demo.frankysdevcorner.workers.dev/"><strong>▶ Launch Live Demo</strong></a>
</p>

**Create. Learn. Explore.**

HANNES is a free, open-source, browser-based node editor for procedural terrain creation. Build landscapes and terrain assets for real projects, compose materials and export your results through a visual graph. Explore the algorithms behind your terrain at your own pace.

You don't need to understand the mathematics to get started. But if you're curious, HANNES helps you discover it.

Local-first, with no required account, cloud service or integrated telemetry. Optional startup update checks contact GitHub and can be disabled in Settings → App → Updates.


[![Alpine Majesty in the HANNES editor](assets/showcase/alpine-majesty.webp)](https://hannes-demo.frankysdevcorner.workers.dev/)

## Inside HANNES

### Node Editor & 3D Preview

Build procedural landscapes by connecting nodes in a visual graph. Explore terrain generators, combine heightmaps and inspect the resulting surface in an interactive 3D preview.

![HANNES node editor showing a terrain composition graph and 3D preview](docs/screenshots/node-editor.webp)

### Material Studio

Create layered terrain materials, manage PBR texture sets and preview surface properties in an interactive workspace. Save material setups and reuse assets from your library. Import, export and remove assets through a consistent list-based Library interface.

![Material Studio with PBR texture channels and illuminated material preview](docs/screenshots/material-studio.webp)

### HANNES Academy

Learn at your own pace with guided lessons, practical templates and step-by-step instructions, from your first terrain to more advanced workflows. Behind the Algorithms introduces the principles of heightmaps, Voronoi, Perlin noise, fractal noise, erosion and vector fields through practical experiments and historical context.

![HANNES Academy showing the Your First Terrain lesson](docs/screenshots/academy.webp)

[**Try HANNES in your browser**](https://hannes-demo.frankysdevcorner.workers.dev/)

## Terrain showcase

These seven examples use **project format 2**. Open the downloadable JSON files in HANNES 1.4.1. In 1.5.1, use Quick start or Library → Templates for editable landscapes.

| Alpine Majesty | Crimson Mesa |
| :---: | :---: |
| [![Alpine Majesty](assets/showcase/alpine-majesty.webp)](assets/showcase/alpine-majesty.webp) | [![Crimson Mesa](assets/showcase/crimson-mesa.webp)](assets/showcase/crimson-mesa.webp) |
| [Download project](projects/showcase/alpine-majesty.json) | [Download project](projects/showcase/crimson-mesa.json) |

| Emerald Archipelago | Nordic Frontier |
| :---: | :---: |
| [![Emerald Archipelago](assets/showcase/emerald-archipelago.webp)](assets/showcase/emerald-archipelago.webp) | [![Nordic Frontier](assets/showcase/nordic-frontier.webp)](assets/showcase/nordic-frontier.webp) |
| [Download project](projects/showcase/emerald-archipelago.json) | [Download project](projects/showcase/nordic-frontier.json) |

| Forgotten World | Little Kingdom |
| :---: | :---: |
| [![Forgotten World](assets/showcase/forgotten-world.webp)](assets/showcase/forgotten-world.webp) | [![Little Kingdom](assets/showcase/little-kingdom.webp)](assets/showcase/little-kingdom.webp) |
| [Download project](projects/showcase/forgotten-world.json) | [Download project](projects/showcase/little-kingdom.json) |

| Blocklands |  |
| :---: | :---: |
| [![Blocklands](assets/showcase/blocklands.webp)](assets/showcase/blocklands.webp) |  |
| [Download project](projects/showcase/blocklands.json) |  |

## Open Source Meets Open Source

**Create in HANNES. Build in Godot.**

Great tools can complement each other. HANNES embraces the open-source ecosystem with dedicated export support for the Godot Engine.

Create your terrain in HANNES, export a Godot-ready GLB file, and drag it into your Godot project. Start building your world.

Terrain geometry, embedded textures, materials, and optional static collision — all through the open glTF 2.0 standard.

No additional plugins. No external conversion tools. No proprietary formats.

Two independent open-source projects, one simple creative workflow.

**From procedural terrain to playable worlds.**

![HANNES terrain instantiated in the Godot 4.7.2 editor](docs/screenshots/godot-terrain.webp)

*Actual import and scene placement in Godot 4.7.2 stable. Runtime collision testing is pending.* See [Export for Godot](docs/NODE-EXPORT.md#export-for-godot).

## Our story

The roots of HANNES go back to experiments with terrain generation around 2007–2008. Back then, its developer wrote a software renderer without DirectX or OpenGL. An old mathematics book, especially its well-worn pages on vectors, was part of that journey. Today, HANNES brings that curiosity into a visual workspace where creating terrain and exploring the mathematics behind it can go hand in hand.

## Project status

> **Project compatibility** — HANNES 1.5.1 uses project format 3 for JSON files, portable ZIPs and recovery. Keep earlier files and their original application version. Projects from 1.4.1 and earlier cannot be opened in 1.5.1. See the [User Guide](docs/USER-GUIDE.md) for saving, recovery and backups.

Version: **1.5.1 Stable**. The [public demo](https://hannes-demo.frankysdevcorner.workers.dev/) is available for exploration.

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
- Start with the Terrain Wizard or explore built-in templates and edit their node graphs.
- Discover contextual parameter guidance and compatible node suggestions.
- Create custom algorithms with Script Nodes and reusable node groups.
- Compose surface materials and PBR layers in Material Studio.
- Inspect terrain in 3D and with dedicated analysis panels.
- Save editable projects and export heightmaps, materials and typed node outputs.
- Export static terrain meshes directly for Godot as GLB, with embedded materials and optional collision.

## Learn HANNES

Start with the [Quick Start](docs/QUICK-START.md) and [User Guide](docs/USER-GUIDE.md). The integrated Academy and Node Handbook provide Getting Started lessons, procedural-generation fundamentals, terrain workshops and node reference information. The [offline Academy](docs/ACADEMY.html) also works directly from the extracted folder.

See [Node Export](docs/NODE-EXPORT.md) and [Privacy](docs/PRIVACY.html) for details. Keep backups of browser-local assets and projects. Only approve scripts from trusted sources; workers are not a security sandbox.

## Development

HANNES uses JavaScript ES modules and locally bundled Three.js. No build step is required to run the editor. See [Architecture](docs/development/ARCHITECTURE.md), [Contributing](docs/CONTRIBUTING.md), [Roadmap](docs/ROADMAP.md) and [Changelog](docs/CHANGELOG.md).

## License

MIT — Copyright (c) 2026 frankysdevcorner. See [LICENSE](LICENSE) and [Third-party notices](THIRD-PARTY-NOTICES.md).

## Development validation

Run the dependency-free regression suite with Node.js 22 using `tests/test-engine.bat` on Windows or `node --experimental-default-type=module --test tests/engine.test.mjs`. See [test scope](tests/README.md) and the [technical audit](docs/TECHNICAL-AUDIT.md).
