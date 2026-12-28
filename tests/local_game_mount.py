"""Network-independent tests of the exact HTTP handler mounted by the launcher."""
from http import HTTPStatus
from io import BytesIO
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from serve_local import StudioHandler, RUNTIME_FILES, game_root_for


class LocalGameMount(unittest.TestCase):
    def setUp(self):
        # The local suite mounts fixtures, even when the real browser suite
        # uses an alternate installation in the same shell.
        isolated = patch.dict('os.environ', {'HANNES_GAME_ROOT': ''})
        isolated.start()
        self.addCleanup(isolated.stop)
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.studio = self.root / 'HANNES-Studio'
        self.studio.mkdir()
        (self.studio/'index.html').write_bytes(b'Studio')
        self.game = self.studio / 'game'
        self.runtime = self.game / 'web-runtime'

    def install(self):
        for name in RUNTIME_FILES:
            path = self.runtime / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(name.encode())
        (self.game/'project.godot').write_bytes(b'private source')

    def request(self, path, method='GET', override=None):
        # Use the actual HTTP request parser and response writer, with an in-memory socket.
        request = f'{method} {path} HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n'.encode()
        response = BytesIO()
        class FakeSocket:
            def makefile(self, mode, *_args):
                return BytesIO(request) if 'r' in mode else response
            def sendall(self, data):
                response.write(data)
        with patch.object(StudioHandler, 'log_message'):
            StudioHandler(FakeSocket(), ('127.0.0.1', 12345), None,
                          studio_root=self.studio, game_root=override)
        head, body = response.getvalue().split(b'\r\n\r\n', 1)
        return int(head.split(b' ')[1]), head, body

    def test_missing_game_does_not_break_studio(self):
        (self.root/'HANNES-Game'/'web-runtime').mkdir(parents=True)
        (self.root/'HANNES-Game'/'web-runtime/runtime.json').write_text('{}')
        self.assertEqual(self.request('/')[2], b'Studio')
        self.assertEqual(self.request('/game/runtime.json')[0], HTTPStatus.NOT_FOUND)
        self.assertEqual(self.request('/game/index.html')[0], HTTPStatus.NOT_FOUND)

    def test_mount_serves_exact_artifacts_and_head(self):
        self.install()
        for name in RUNTIME_FILES:
            code, headers, body = self.request('/game/'+name)
            self.assertEqual(code, HTTPStatus.OK)
            self.assertEqual(body, name.encode())
            self.assertIn(b'Cache-Control: no-store', headers)
        code, headers, body = self.request('/game/index.wasm','HEAD')
        self.assertEqual(code, HTTPStatus.OK)
        self.assertIn(b'Content-Type: application/wasm', headers)
        self.assertEqual(body,b'')
        self.assertEqual(self.request('/game/index.html?embedded=1')[2],b'index.html')

    def test_only_complete_runtime_is_exposed(self):
        self.install()
        (self.studio/'game').mkdir(exist_ok=True)
        (self.studio/'game/hidden.txt').write_bytes(b'old runtime')
        for path in ('/game/','/game','/game/project.godot','/game/../project.godot',
                     '/game/%2e%2e/project.godot','/game/hidden.txt','/foo/../game/hidden.txt','/game/licenses/'):
            self.assertEqual(self.request(path)[0], HTTPStatus.NOT_FOUND)
        (self.runtime/'index.wasm').unlink()
        self.assertEqual(self.request('/game/runtime.json')[0], HTTPStatus.NOT_FOUND)
        # A symlink to Game source must not escape the mounted runtime.
        try:
            (self.runtime/'index.wasm').symlink_to(self.game/'project.godot')
        except OSError:
            return  # Windows may not grant symlink creation; all other checks still run.
        self.assertEqual(self.request('/game/index.wasm')[0], HTTPStatus.NOT_FOUND)

    def test_updates_and_replacement_without_restart(self):
        self.assertEqual(self.request('/game/runtime.json')[0],404)
        self.install()
        self.assertEqual(self.request('/game/runtime.json')[0],200)
        (self.runtime/'index.pck').write_bytes(b'new pack')
        self.assertEqual(self.request('/game/index.pck')[2],b'new pack')
        (self.runtime/'runtime.json').unlink()
        self.assertEqual(self.request('/game/runtime.json')[0],404)

    def test_explicit_game_root(self):
        with patch.dict('os.environ',{'HANNES_GAME_ROOT':str(self.root/'alternate')}):
            self.assertEqual(game_root_for(self.studio),self.root/'alternate')
            self.assertEqual(game_root_for(self.studio,self.game),self.game)
        with patch.dict('os.environ',{},clear=True):
            self.assertEqual(game_root_for(self.studio),self.game)


if __name__ == '__main__':
    unittest.main()
