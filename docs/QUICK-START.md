# HANNES 1.10.1 Stable — Quick Start

**English interface**

Upgrading from 1.4.1 or earlier? Keep your original installation and project files. Version 1.10.1 uses project format 3. Extract it into a separate folder.

Create procedural landscapes with a visual graph. Start with a ready-made terrain, change a few parameters, and export a heightmap. You do not need to learn every node first.

## Optional Terrain Wizard

Choose **Terrain Wizard** in the empty graph or **Project → New Project**. Select a landscape, customize it using the calculated draft, then review and create the editable node graph. Choose **Empty project** to skip this workflow. The draft uses up to 128 × 128; the graph uses your selected resolution.


## 1. Start HANNES

Extract the entire ZIP into a folder you can write to. Keep the directory structure intact.

### Windows

Install Python 3.9 or newer and ensure `python` is available on your PATH. Double-click `start-hannes.bat` to start the local server and open the browser. Alternatively, open a terminal in the extracted folder and run:

```sh
python tools/serve_local.py --port 8000
```

### Linux and macOS

Open a terminal in the extracted folder (the directory containing `index.html`). Check that Python 3 is installed with `python3 --version`. If it is missing, install Python 3 using your distribution's package manager or the Python website on macOS. Run:

```sh
python3 tools/serve_local.py --port 8000
```

For Play World, download [HANNES Game](https://github.com/FrankysDevCorner/HANNES-Game/releases) and extract its ZIP into the Studio directory so that `game/web-runtime/runtime.json` exists. Use the local launcher above. The hosted Studio-only edition remains usable without Game.

### All platforms

Open `http://localhost:8000` in a modern desktop browser with WebGL enabled. Keep the server terminal open while working; press Ctrl+C to stop it. The local server binds to loopback only and is not intended for public hosting. If port 8000 is occupied, stop the other service or choose another port and use the matching browser URL. Browser-local data is specific to the origin, including the port.

If you already have a static web server, serve the extracted directory and open its URL instead. No launcher or Python installation is needed in that case. Do not open the editor directly via `file://`.

On the welcome screen, click **Enter Editor** when you are ready. **Explore Academy** opens the offline lessons in a separate tab. The editor never starts automatically. The showcase slides automatically between three groups of landscapes. With reduced motion enabled, all landscapes are displayed without animation. See the [local-first privacy guide](PRIVACY.html).

HANNES includes its Three.js renderer. No npm installation is required to run the application. Browser zoom should be 100%; the initial HANNES UI scale is 100%.

## 2. Make your first terrain

The default working resolution is 256 × 256 unless you have saved a different preference. Choose **Project → HANNES Settings → Project → Terrain** to set the resolution for new nodes and templates. Existing nodes keep their settings.

On an empty graph, select **Emerald Valley** in Quick start. Select Noise, press **Shift+P** and try **Rocky slopes**. Use **Undo** to return to the original settings. If examples are hidden, enable them under **Project → HANNES Settings → App → Quick start**.

For a different starting point, choose **Project → New Project** to open the Terrain Wizard. Select a starting landscape or an empty graph. The wizard creates editable nodes using the default terrain resolution. Save your existing project before replacing it.

- Click **Library → Templates**, select **Beginner**, and search for **Emerald Valley**. Alternatively, start with the featured **Game Worlds** category for textured, game-oriented landscapes.
- Choose **Insert nodes** or **Insert as nodes** (depending on the template's default insertion mode). This gives you an editable graph rather than a single group. Click **Fit** if necessary.
- Select a node and change one parameter in **Properties**. Try the Noise seed, then compare the result in **3D View**. Use Undo if you prefer the previous result.
- In the 3D view, drag to orbit, scroll to zoom, and right-drag to pan. Select **Reset camera** to return to the default view.

## 3. Understand the workspace

| Area | Purpose |
| --- | --- |
| Graph (left) | Add nodes from the Nodes palette, connect compatible output and input ports, and organize the terrain workflow. |
| 3D View (right, top) | Inspect terrain, edit paths and place pads. Hover over the icons for tool names. |
| Properties (right, bottom) | Edit the selected node and its parameters. |

A fresh project starts with an empty graph. To build one manually, add **Noise** and **Terrain Output (Simple)** from the palette, connect the Noise heightmap output to the terrain output heightmap input, and select the output in the preview if needed.

Drag the divider to give a panel more room. Use the **Float** icon (↗) to detach a panel, drag its header to move it, resize its edges, and use the **Dock** icon (↙) to return it to the workspace. The **Expand** icon enlarges a panel; the **Restore** icon or Escape restores it. Hover over the icon for its action. **Workspace → Reset layout** restores the factory workspace (79% Graph, 21% right column, analysis panels hidden). Your layout is saved in your browser.

## 4. Learn as you go

Click **Academy** in the Graph toolbar for practical tutorials. Start with **Your First Terrain** and **Thinking in Nodes**. Each lesson links to its practice templates and Node Handbook entries. The Behind the Algorithms section covers heightmaps, Voronoi, Perlin noise, fractal noise and erosion. Completion is marked manually and saved in this browser. You can also open the [complete offline Academy guide](ACADEMY.html) directly from the extracted folder.

Click **Node Handbook** in the Graph toolbar to see node purposes, ports, parameters and related templates. You can also right-click a node and choose **Node Handbook** to open its entry, or open it from Hannes. The toolbar works independently of the companion. Use its search and category filters to explore other nodes. Try a technical showcase such as **Topographic Atlas** when you want to explore contours, or **PBR Map Production** for surface maps.

When you need more tools, enable **Terrain Cross-Section**, **Terrain Time Machine**, or **Before / After** from **Workspace**. These panels are hidden initially. Hannes starts visible and quiet, with walking and voice disabled. Customize the companion and display under **Project → HANNES Settings**.

## 5. Save and export

- **Project → Save Project** or **Ctrl+S** (**Cmd+S** on macOS) downloads editable JSON, or a ZIP if the project references Library assets. **Open Project** accepts both. HANNES 1.10.1 uses project format 3. Open older files in their original build. Save a separate copy before experimenting.
- For a project that references imported textures or PBR assets, use **Save Project** and **Open Project**; referenced assets are included automatically when needed. Keep backups of original assets and any custom library entries.
- Right-click a connected **Terrain Output (Simple)** and choose **Export**. Select **Heightmap / color texture** as the export type, then select **Heightmap**, choose PNG or RAW, and click **Export** once evaluation finishes. The heightmap is 16-bit. A color texture is available when the appropriate material is connected. The ZIP includes a manifest.
- For Godot, choose **Godot Terrain (.glb)** in the same Export dialog, then select **Single mesh** or a chunk grid and optional static collision. See [Node Export](NODE-EXPORT.md#export-for-godot).
- Other output types have their own export options. A **Contour Lines** node exports color map PNGs and 16-bit masks.

## 6. Good to know

Settings, layout, custom library data and imported assets are browser-local. Use the same browser profile and URL (including port) to access them. Clearing site data removes local preferences and stored assets. Export important work before changing browser or computer. Project JSON alone is not a complete asset backup.

Script Nodes require WebAssembly and run in a locally bundled QuickJS engine without browser APIs. Approve only scripts and projects from sources you trust. Large terrain resolutions and simulations can take longer and use substantial memory. Start with a small resolution and increase it when ready to export.

If the app does not load, check that the server is running, that the port is free, and that WebGL is available. If a panel is too narrow, resize or expand it. If the interface is too small or large, adjust **App → UI scale** in HANNES Settings rather than combining two independent zoom settings.

See the [User Guide](USER-GUIDE.md) for task-oriented workflows, or open **Node Handbook** for individual node reference.
