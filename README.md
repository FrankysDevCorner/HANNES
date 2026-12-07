# HANNES

**Heightmap Advanced Node Network Editing System**

<p align="center">
  <strong>Easy to learn. Powerful by design.</strong>
</p>

<p align="center">
  <a href="https://hannes-demo.frankysdevcorner.workers.dev/"><strong>▶ Launch Live Demo</strong></a>
</p>

HANNES is a browser-based, modular node editor for procedural terrain creation. Build landscapes, experiment with terrain processes, compose materials and export your results through a visual graph.

Local-first, with no required account, cloud service or integrated telemetry.


[![HANNES welcome screen — Create without boundaries](docs/screenshots/welcome.webp)](https://hannes-demo.frankysdevcorner.workers.dev/)

## Inside HANNES

### Node Editor & 3D Preview

Build procedural landscapes by connecting nodes in a visual graph. Explore terrain generators, combine heightmaps and inspect the resulting surface in an interactive 3D preview.

![HANNES node editor showing a terrain composition graph and 3D preview](docs/screenshots/node-editor.webp)

### Material Studio

Create layered terrain materials, manage PBR texture sets and preview surface properties in an interactive workspace. Save material setups and reuse assets from your library.

![Material Studio with PBR texture channels and illuminated material preview](docs/screenshots/material-studio.webp)

### HANNES Academy

Learn at your own pace with guided lessons, practical templates and step-by-step instructions, from your first terrain to more advanced workflows.

![HANNES Academy showing the Your First Terrain lesson](docs/screenshots/academy.webp)

[**Try HANNES in your browser**](https://hannes-demo.frankysdevcorner.workers.dev/)

## Terrain showcase

A selection of calculated terrain previews from the built-in templates. Open the live demo to explore and edit them yourself.

| Emerald Valley | The Great Divide | Frozen Wasteland |
| :---: | :---: | :---: |
| ![Emerald Valley terrain preview](assets/template-thumbnails/terraforge-starter-emerald-valley.png) | ![The Great Divide terrain preview](assets/template-thumbnails/terraforge-starter-great-divide.png) | ![Frozen Wasteland terrain preview](assets/template-thumbnails/terraforge-starter-frozen-wasteland.png) |
| **The Ancient Earth** | **Continental Crossroads** | **Silver Tides** |
| ![The Ancient Earth terrain preview](assets/template-thumbnails/terraforge-starter-ancient-earth.png) | ![Continental Crossroads terrain preview](assets/template-thumbnails/terraforge-starter-continental-crossroads.png) | ![Silver Tides terrain preview](assets/template-thumbnails/terraforge-starter-silver-tides.png) |

## Project status

Version 1.0.1 · Build 42.1.0.23. The [public demo](https://hannes-demo.frankysdevcorner.workers.dev/) is available for exploration.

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
- Explore built-in templates and edit their node graphs.
- Compose surface materials and PBR layers in Material Studio.
- Inspect terrain in 3D and with dedicated analysis panels.
- Save editable projects and export heightmaps, materials and typed node outputs.

## Learn HANNES

Start with the [Quick Start](docs/QUICK-START.md) and [User Guide](docs/USER-GUIDE.md). The integrated Academy and Node Handbook provide guided workflows and node reference information. The [offline Academy](docs/ACADEMY.html) also works directly from the extracted folder.

See [Node Export](docs/NODE-EXPORT.md) and [Privacy](docs/PRIVACY.html) for details. Keep backups of browser-local assets and projects. Only approve scripts from trusted sources; workers are not a security sandbox.

## Development

HANNES uses JavaScript ES modules and locally bundled Three.js. No build step is required to run the editor. See [Architecture](docs/ARCHITECTURE.md), [Contributing](CONTRIBUTING.md), [Roadmap](docs/ROADMAP.md) and [Changelog](CHANGELOG.md).

## License

MIT — Copyright (c) 2026 frankysdevcorner. See [LICENSE](LICENSE) and [Third-party notices](THIRD-PARTY-NOTICES.md).
