"""Serve Studio and an independently installed HANNES Game runtime on loopback.

Game is optional. Only the Web runtime's documented public artifacts are served;
no Game source files, fixtures or project directories are exposed by /game/.
"""
import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
import posixpath
from pathlib import Path
import urllib.parse
import webbrowser

ROOT = Path(__file__).resolve().parents[1]
RUNTIME_FILES = frozenset({
    "runtime.json", "index.html", "index.js", "index.wasm", "index.pck",
    "index.png", "index.icon.png", "index.apple-touch-icon.png",
    "index.audio.worklet.js", "index.audio.position.worklet.js",
    "studio-bridge.js", "licenses/GODOT-LICENSE.txt",
    "licenses/GODOT-COPYRIGHT.txt",
})


def game_root_for(studio_root, override=None):
    """Choose one explicit installation, never search arbitrary directories."""
    return Path(override or os.environ.get("HANNES_GAME_ROOT")
                or (Path(studio_root).resolve() / "game")).expanduser().resolve()


class StudioHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, studio_root=ROOT, game_root=None, **kwargs):
        self.game_root = game_root_for(studio_root, game_root)
        super().__init__(*args, directory=str(studio_root), **kwargs)

    def runtime_file(self, name):
        if name not in RUNTIME_FILES:
            return None
        try:
            root = (self.game_root / "web-runtime").resolve(strict=True)
            path = (root / name).resolve(strict=True)
            if (not root.is_relative_to(self.game_root)
                    or not path.is_relative_to(root) or not path.is_file()):
                return None
            return path
        except (OSError, RuntimeError, ValueError):
            return None

    def send_head(self):
        path = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        # Intercept the reserved mount including the Studio-local game folder.
        normalized = posixpath.normpath(path)
        is_mount = lambda value: value == "/game" or value.startswith("/game/")
        if not (is_mount(path) or is_mount(normalized)):
            return super().send_head()
        if not is_mount(path):
            self.send_error(404, "Invalid HANNES Game runtime path")
            return None
        name = path.removeprefix("/game/")
        file = self.runtime_file(name)
        if file is None or (name == "runtime.json" and
                            any(self.runtime_file(n) is None for n in RUNTIME_FILES)):
            self.send_error(404, "HANNES Game runtime asset not installed")
            return None
        try:
            stream = file.open("rb")
            stat = os.fstat(stream.fileno())
        except OSError:
            self.send_error(404, "HANNES Game runtime asset unavailable")
            return None
        self.send_response(200)
        content_type = {"index.wasm": "application/wasm",
                        "runtime.json": "application/json"}.get(name, self.guess_type(str(file)))
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(stat.st_size))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        return stream


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--game-root", type=Path,
                        help="Game installation directory (default: Studio/game)")
    parser.add_argument("--open", action="store_true", help="Open Studio in the default browser")
    args = parser.parse_args()
    game_root = game_root_for(ROOT, args.game_root)
    handler = functools.partial(StudioHandler, studio_root=ROOT, game_root=game_root)
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        url = f"http://localhost:{server.server_port}/"
        print(f"[INFO] Studio: {url}", flush=True)
        print(f"[INFO] Game installation: {game_root}", flush=True)
        if not (game_root / "web-runtime/runtime.json").is_file():
            print("[INFO] Game is optional; Play World requires the separate Game Developer package.", flush=True)
        if args.open:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
