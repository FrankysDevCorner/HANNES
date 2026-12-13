"""Private upgrade checks. Run with the same dependencies as browser_smoke.py."""
import functools
import json
import os
import threading
import unittest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *args):
        pass


class NamingUpgrade(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
        cls.addClassCleanup(server.server_close)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.shutdown)
        cls.url = f'http://127.0.0.1:{server.server_port}/'
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=os.environ.get('HANNES_CHROMIUM_PATH'),
            args=['--enable-unsafe-swiftshader', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.p = self.browser.new_page(viewport={'width': 1600, 'height': 1000})
        self.addCleanup(self.p.close)
        self.p.set_default_timeout(120000)
        self.p.goto(self.url + 'docs/PRIVACY.html')

    def test_clean_profile(self):
        names = self.p.evaluate("""async () => {
          const { openAssetStore } = await import('/src/editor/assets/asset-store.js');
          (await openAssetStore()).close();
          return (await indexedDB.databases()).map(x => x.name);
        }""")
        self.assertIn('hannes-assets', names)
        self.assertNotIn('terraforge-assets', names)

    def test_existing_profile(self):
        p = self.p
        lessons = json.loads((ROOT / 'src/academy/lessons.json').read_text(encoding='utf8'))
        progress = dict(lesson=lessons[1]['id'], completed=[lessons[0]['id']])
        p.evaluate("""async progress => {
          localStorage.setItem('terraforge-academy-progress-v1', JSON.stringify(progress));
          localStorage.setItem('terraforge-ui-scale-v1','0.9');
          localStorage.setItem('terraforge-default-terrain-resolution-v1','512');
          localStorage.setItem('terraforge-hannes-mascot-enabled-v1','true');
          await new Promise((resolve, reject) => {
            const req = indexedDB.open('terraforge-assets',2);
            req.onupgradeneeded = () => {
              req.result.createObjectStore('collections',{keyPath:'id'});
              req.result.createObjectStore('assets',{keyPath:'id'}).put({id:'test',blob:new Blob(['original'])});
            };
            req.onsuccess = () => {req.result.close(); resolve()};
            req.onerror = () => reject(req.error);
          });
        }""", progress)
        p.goto(self.url)
        p.reload()
        p.click('#hannes-startup-enter')
        p.wait_for_selector('#hannes-startup', state='hidden')
        p.locator('#academy-open').evaluate('el => el.click()')
        self.assertEqual(p.locator('#hannes-academy progress').evaluate('p=>p.value'),1)
        self.assertEqual(p.evaluate("JSON.parse(localStorage.getItem('hannes-academy-progress-v1'))"),progress)
        self.assertEqual(p.evaluate("document.documentElement.style.getPropertyValue('--hannes-ui-scale')"),'0.9')
        self.assertEqual(p.evaluate("localStorage.getItem('hannes-default-terrain-resolution-v1')"),'512')
        self.assertEqual(p.evaluate("localStorage.getItem('hannes-mascot-enabled-v1')"),'true')
        self.assertEqual(p.evaluate("""async () => {
          const {openAssetStore} = await import('/src/editor/assets/asset-store.js');
          const store = await openAssetStore();
          const item = await store.get('test');
          store.close();
          return item.blob.text();
        }"""),'original')
        self.assertEqual(p.locator('#hannes-mascot svg text').first.text_content(),'H')
        print(p.evaluate("""() => {
          const main=document.querySelector('main'), props=document.querySelector('#props-panel');
          return [main.className,getComputedStyle(main).display,getComputedStyle(props).position,
            getComputedStyle(props).overflow];
        }"""))


if __name__ == '__main__':
    unittest.main()
