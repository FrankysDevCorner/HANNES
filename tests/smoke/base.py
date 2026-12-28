"""Shared setup, page helpers and constants of the editor smoke tests."""
import functools
import os
from pathlib import Path
import sys
import threading
import unittest
from http.server import ThreadingHTTPServer

from playwright.sync_api import expect, sync_playwright

TESTS = Path(__file__).resolve().parents[1]
ROOT = Path(os.environ.get('HANNES_DISTRIBUTION_ROOT', TESTS.parent)).resolve()
sys.path.insert(0, str(TESTS.parent / 'tools'))
from serve_local import StudioHandler

# Play World exists only with HANNES Game installed. Count Studio's own tools.
STUDIO_TOOLS = '.view-tool:visible:not(#play-world)'

# Whether a Game module is installed locally must not change the results.
# "none" hides it, "stub" reports a compatible one without starting a world.
GAME = os.environ.get('HANNES_SMOKE_GAME', 'none')
GAME_STUB = {'id': 'hannes-game', 'version': '0.44.0', 'protocol': 'hannes-web-play-v2', 'worldFormat': 2,
             'entry': 'index.html', 'features': ['asset-anchors-v1', 'saved-world-v1']}


def answer_game_manifest(route, game):
    if game == 'stub':
        route.fulfill(json=GAME_STUB)
    else:
        route.fulfill(status=404, body='Not installed')


class SmokeCase(unittest.TestCase):
    game = GAME  # game_browser.py sets "installed" to use the real module

    def field_scene(self, kind, mode="mask", reference=True):
        p = self.page
        p.set_viewport_size(dict(width=1600,height=960))
        p.click('#quick-blank')
        p.evaluate("""async ([type,mode,reference])=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {view}=await import('/src/viewer/state.js');
          const base=reference && createNode("noise",10,40);
          const id=createNode(type,250,40);
          window.target=()=>s.graph.nodes.find(n=>n.id===id);
          if(type==="field-painter") target().parameters.fieldMode=mode;
          const out=createNode("output",500,40);
          if(base) connect(base,"heightmap",id,"heightmap");
          connect(id,"heightmap",out,"heightmap");
          window.choose=()=>select(id);
          window.ready=()=>s.fieldSample?.node===target() && s.fieldSample.surface===view.heightmap;
          window.tint=()=>view.scene.getObjectByName("Field overlay");
          window.normal=()=>s.snapshotPreview && s.snapshotPreview===view.heightmap && !tint();
          choose();
        }""",[kind,mode,reference])
        p.wait_for_function("()=>!!normal()")
        return p.locator('#three canvas')

    def _assert_quick_terrain(self, p, types):
        # Quick Start uses the same authored templates as the Library. The
        # extra visible Remap is intentional: verify the exact editable chain,
        # its relief stage and terrain output rather than merely counting nodes.
        actual = p.evaluate("""async()=>{
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {evaluateGraph}=await import('/src/engine/core/graph.js');
          const nodes=s.graph.nodes, last=nodes.at(-1);
          const relief=nodes.filter(n=>n.title==='Template Height');
          const {result}=evaluateGraph(s.graph,{outputNodeId:last.id});
          return {types:nodes.map(n=>n.type),relief:relief.map(n=>[n.type,n.parameters.outputEnd,n.parameters.clamp]),
            bounded:!!result?.data?.length&&result.data.every(h=>Number.isFinite(h)&&h>=-1e-6&&h<=.500001)};
        }""")
        self.assertEqual(actual,{'types':types,'relief':[['remap',.5,False]],'bounded':True})

    @classmethod
    def setUpClass(cls):
        handler = functools.partial(StudioHandler, studio_root=ROOT)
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
        if self.game != 'installed':
            context.route('**/game/runtime.json', lambda route: answer_game_manifest(route, self.game))
        if self.game not in ('none', 'stub', 'installed'):
            raise ValueError('HANNES_SMOKE_GAME must be none or stub')
        self.page.goto(self.url)
        expect(self.page.locator('#hannes-startup-enter')).to_be_enabled(timeout=30000)
        self.page.locator('#hannes-startup-enter').click()
        expect(self.page.locator('#graph-stage')).to_be_visible(timeout=30000)
        expect(self.page.locator('#hannes-startup')).to_be_hidden(timeout=30000)

    def tearDown(self):
        self.assertEqual(self.errors, [], 'Uncaught browser errors')

    def _open_node_export(self, node_id):
        p = self.page
        node = p.locator(f'.graph-node[data-id="{node_id}"]')
        node.dispatch_event('contextmenu', {'button': 2, 'clientX': 400, 'clientY': 250})
        menu = p.locator('#node-context-menu')
        expect(menu).to_be_visible()
        entries = menu.locator('[data-action-id^="node.export"]')
        expect(entries).to_have_count(1)
        expect(entries).to_have_text('Export')
        entries.click()
        dialog = p.get_by_role('dialog', name='Export', exact=True)
        expect(dialog).to_be_visible()
        expect(p.locator('.hannes-export-overlay')).to_have_count(1)
        return dialog

    def check_path_placement(self,kind,hint):
        p = self.page
        p.set_viewport_size(dict(width=1920, height=1080))
        p.click('#quick-blank')
        p.evaluate("kind=>window.pathType=kind",kind)
        p.evaluate("""async () => {
            const {createNode, connect} = await import('/src/editor/graph/model.js');
            const {select} = await import('/src/editor/graph/selection.js');
            const n = createNode('noise', 10, 70);
            const a = createNode(window.pathType, 260, 60);
            const o = createNode('output', 540, 60);
            connect(n, 'heightmap', a, 'heightmap');
            connect(a, 'heightmap', o, 'heightmap');
            select(a);
        }""")
        def ready():
            expect(p.locator('#graph-status')).to_contain_text('Ready', timeout=20000)
        def params():
            return p.evaluate("""async () => {
              const {editorState:s} = await import('/src/editor/app/state.js');
              return s.graph.nodes.find(n=>n.type===window.pathType).parameters;
            }""")
        ready()
        self.assertEqual(params()['points'], [])
        icon = p.locator('#pad-edit .route')
        expect(icon).to_be_visible()
        p.click('#pad-edit')
        expect(icon).to_be_visible()
        expect(p.locator('#pad-edit')).to_have_attribute('aria-pressed', 'true')
        expect(p.locator('#pad-edit')).to_have_css('background-color', 'rgb(141, 199, 163)')
        canvas = p.locator('#three canvas')
        box = canvas.bounding_box()
        x, y = box['x']+box['width']/2, box['y']+box['height']/2
        p.mouse.click(x-54, y)
        ready()
        expect(p.locator('#pad-hint')).to_contain_text(hint)
        p.mouse.click(x+54, y)
        ready()
        original = params()['points']
        self.assertEqual(len(original), 2)
        def grip(name, i):
            el = p.locator(f'[data-grip="{name}"][data-index="{i}"]')
            expect(el).to_be_visible(timeout=12000)
            pos = el.bounding_box()
            return pos['x']+pos['width']/2, pos['y']+pos['height']/2
        p.mouse.click(*grip('insert', 1))
        ready()
        inserted = params()['points']
        self.assertEqual(len(inserted), 3)
        for cancel in (True, False):
            a, b = grip('point', 1)
            p.mouse.move(a, b)
            p.mouse.down()
            p.mouse.move(a+8, b-23, steps=4)
            if cancel:
                p.keyboard.press('Escape')
            p.mouse.up()
            ready()
            self.assertEqual(params()['points']==inserted, cancel)
        moved = params()['points']
        p.click('#undo-action')
        ready()
        self.assertEqual(params()['points'], inserted)
        p.click('#redo-action')
        ready()
        self.assertEqual(params()['points'], moved)
        p.select_option('#road-point', '1')
        p.click('#road-remove')
        ready()
        self.assertEqual(params()['points'], original)
        p.select_option('#road-point', '1')
        p.fill('#road-x','0.75')
        p.press('#road-x','Tab')
        ready()
        self.assertEqual(params()['points'][1]['x'], 0.75)
        self.assertTrue(p.evaluate("""async () => {
          const {editorState:s} = await import('/src/editor/app/state.js');
          return !!s.evaluationWorker && s.workerAvailable && s.snapshotPreview.metadata.operation===window.pathType;
        }"""))
        p.evaluate("window.dispatchEvent(new Event('pagehide'))")
        p.wait_for_function("""async () => {
          const {decodeSnapshotProject} = await import('/src/editor/project/snapshots.js');
          const records = await new Promise(resolve => {
            const open = indexedDB.open('hannes-recovery-v3');
            open.onsuccess = () => {
              const db = open.result;
              if (!db.objectStoreNames.contains('drafts')) { db.close(); resolve([]); return; }
              const read = db.transaction('drafts').objectStore('drafts').getAll();
              read.onsuccess = () => { db.close(); resolve(read.result); };
            };
          });
          return records.some(r=>decodeSnapshotProject(r.text).graph.nodes.some(n=>
            n.type===window.pathType && n.parameters.points.length===2 && n.parameters.points[1].x===0.75));
        }""",timeout=12000)
