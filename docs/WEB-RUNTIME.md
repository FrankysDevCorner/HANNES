# Studio and Game integration

Studio and Game are separate Developer distributions. Studio ships no Game WASM, PCK, loader or assets. Game owns its source, build tooling and prebuilt `web-runtime/`. The local Studio launcher serves its own files and mounts the optional `HANNES-Studio/game/web-runtime/` at `/game/` on loopback; a different folder can be configured explicitly. The Game source tree is not mounted. Runtime assets are allowlisted, not directory-listed, and served without caching so an updated installation is loaded on the next play. Python 3.9+ is required for this launcher.

Studio preflights `/game/runtime.json` before evaluating the world. The integration currently requires:

- `id`: `hannes-game`
- `version`: semantic version of the Game runtime
- `protocol`: `hannes-web-play-v2`
- `worldFormat`: 2
- `entry`: `index.html`

The manifest is served only when all required runtime files exist. The existing same-origin frame/source and bounded message validation remains unchanged. This is a deliberately specialized Studio integration, not DRM. Independently installed Game versions that advertise the same contract can be used without bundling or changing Studio. Existing world ZIP export remains available.

One local HTTP origin is intentional: it avoids a second server, CORS, pairing, additional clicks and loosening the existing message validation. A custom static host would need to map the external runtime at the same origin. No network service or publication was introduced.

## Game versions

Studio decides by the features listed in the runtime manifest, not by a version number. These are the first Game versions that provide them:

| Studio function | Manifest feature | First Game version |
| --- | --- | --- |
| Play World | `asset-anchors-v1` (required) | R16 (0.15.0) |
| Save and open Game Worlds | `saved-world-v1` | R45 (0.44.0) |
| Textures per terrain chunk | `terrain-chunk-textures-v1` | R52 (0.51.0) |

## Play and return

Enable Game under **Project → HANNES Settings → Game**. Game reports current draft, busy and world revision information through the editor-session feature. Apply or discard open edits before leaving. Saving an editable world and exporting a standalone project are separate operations.

The current Studio project remains open when Play World starts. Studio transfers the selected world archive to the same-origin player. A saved world contains the original terrain and Game settings and can be reopened without recalculating the graph. Use **Save Project** for the editable graph.

## Verification

Run the engine and local groups in `tests/quality_gate.py`. With Game installed, run the integration group for a browser play, export and return test. See the [regression guide](../tests/README.md).
