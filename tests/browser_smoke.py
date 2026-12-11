"""Optional browser smoke checks; run from any directory with Playwright installed."""
import functools
import os
import threading
import unittest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]

class BrowserSmoke(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        handler = functools.partial(SimpleHTTPRequestHandler, directory=str(ROOT))
        server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
        cls.addClassCleanup(server.server_close)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.shutdown)
        cls.url = f'http://127.0.0.1:{server.server_port}/'
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        executable = os.environ.get('HANNES_CHROMIUM_PATH')
        cls.browser = pw.chromium.launch(executable_path=executable, args=['--enable-unsafe-swiftshader'])
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        context = self.browser.new_context(viewport={'width': 1600, 'height': 1000})
        self.addCleanup(context.close)
        self.errors = []
        self.page = context.new_page()
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(self.url) else route.abort())
        self.page.goto(self.url)
        expect(self.page.locator('#tf-startup-enter')).to_be_enabled(timeout=30000)
        self.page.locator('#tf-startup-enter').click()
        expect(self.page.locator('#graph-stage')).to_be_visible(timeout=30000)
        expect(self.page.locator('#tf-startup')).to_be_hidden(timeout=30000)

    def tearDown(self):
        self.assertEqual(self.errors, [], 'Uncaught browser errors')

    def test_startup(self):
        expect(self.page.locator('#node-palette-search')).to_be_visible()
        expect(self.page.locator('.graph-brand')).to_contain_text('Stable')

    def test_library(self):
        self.page.locator('#toggle-node-palette').click()
        expect(self.page.locator('#tf-library-modal')).to_be_visible()
        self.page.locator('#tf-library-close').click()
        expect(self.page.locator('#tf-library-modal')).to_be_hidden()

    def test_learning_windows(self):
        for trigger, window in [('academy-open', 'tf-academy'), ('node-handbook-open', 'tf-node-handbook')]:
            self.page.locator('#' + trigger).click()
            expect(self.page.locator('#' + window)).to_be_visible()
            self.page.locator('#' + window + ' [data-close]').click()
            expect(self.page.locator('#' + window)).to_be_hidden()

    def test_insert_node(self):
        nodes = self.page.locator('#nodes-layer > .graph-node')
        count = nodes.count()
        self.page.locator('#node-palette-search').fill('Noise')
        button = self.page.locator('.node-palette-item > button:first-child').filter(has_text='Noise').first
        button.click()
        expect(nodes).to_have_count(count + 1)

if __name__ == '__main__':
    unittest.main(verbosity=2)
