"""Local browser regression tests for the Script Node consent boundary."""
import functools
import os
import threading
import unittest
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect
from naming_browser import ROOT, Handler

class CountingHandler(Handler):
    # Count both nested preview workers and direct export workers.
    def do_GET(self):
        if self.path.endswith('/script-heightmap-worker.js'):
            self.server.starts += 1
        super().do_GET()

    def end_headers(self):
        if self.path.endswith('/script-heightmap-worker.js'):
            self.send_header('Cache-Control', 'no-store')
        super().end_headers()

class ScriptPermissions(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        server = cls.server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(CountingHandler, directory=str(ROOT)))
        cls.addClassCleanup(server.server_close)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.shutdown)
        cls.url = f'http://127.0.0.1:{server.server_port}/docs/PRIVACY.html'
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=os.environ.get('HANNES_CHROMIUM_PATH'),
            args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.server.starts = 0
        p = self.p = self.browser.new_page(viewport={'width': 1280, 'height': 720})
        self.addCleanup(p.close)
        p.set_default_timeout(10000)
        p.goto(self.url)
        p.evaluate("""async () => {
          document.body.innerHTML='<div id="graph-status"></div>';
          const {dispatchEvaluation}=await import('/src/editor/evaluation/dispatch.js');
          const {editorState}=await import('/src/editor/app/state.js');
          const {exportSingleNode}=await import('/src/editor/export/packages/single-node.js');
          const {importScript,scriptPresetParameters}=await import('/src/editor/library/script-library.js');
          const perm=await import('/src/editor/evaluation/script-execution-permission.js');
          window.reset=perm.resetScriptExecutionPermission;
          window.ask=perm.requestScriptExecutionPermission;
          window.s={id:'s',type:'script-heightmap',parameters:{source:'return 0.25;'}};
          window.edge=(a,b)=>({from:{node:a,output:'heightmap'},to:{node:b,input:'heightmap'}});
          window.g=editorState.graph={nodes:[{id:'n',type:'noise',parameters:{seed:3,resolution:32}},
              s,{id:'o',type:'output',parameters:{}}],connections:[edge('n','s'),edge('s','o')]};
          window.dispatch=dispatchEvaluation;
          window.start=()=>{window.result=null;dispatchEvaluation([{key:'a',graph:g,outputNodeId:'o'}],
            ([a])=>{window.result=a.error||a.result.data[0]})};
          window.importExample=()=>{s.parameters=scriptPresetParameters(importScript({
            format:'hannes-script',version:1,title:'Example',description:'',source:'return 0.75;',
            parameters:{scriptInputMode:'legacy',scriptResolution:32}},'example'))};
          window.doExport=()=>{window.exportDone=false;exportSingleNode('s').then(()=>window.exportDone=true)};
        }""")
        self.d = p.locator('dialog.script-execution-permission[open]')

    def confirm(self, allow=True):
        self.d.locator('footer button').nth(int(allow)).click()

    def result(self):
        self.p.wait_for_function('window.result != null')
        return self.p.evaluate('window.result')

    def test_long_source_keeps_decision_accessible(self):
        self.p.add_style_tag(url='/src/editor/properties/panel/parameter-rows.css')
        self.p.evaluate("""() => {
          s.parameters.source='// <b>literal</b> '.repeat(3000)+'\\nreturn 1;';
          start();
        }""")
        self.d.locator('summary').click()
        expect(self.d.locator('pre b')).to_have_count(0)
        expect(self.d.locator('footer button').last).to_be_in_viewport()
        self.confirm(False)
        self.assertIn('not approved', self.result())

    def test_denial_and_reset(self):
        self.p.evaluate('start()')
        self.confirm(False)
        self.assertIn('not approved', self.result())
        self.assertEqual(self.server.starts, 0)
        self.p.evaluate('start()')
        self.confirm()
        self.assertEqual(self.result(), .25)
        self.p.evaluate('reset();start()')
        expect(self.d).to_be_visible()
        self.p.keyboard.press('Escape')
        self.assertIn('not approved', self.result())

    def test_parameter_edit_import_and_undo(self):
        self.p.evaluate('start()')
        self.confirm()
        self.assertEqual(self.result(), .25)
        self.p.evaluate('s.parameters.params={gain:2};start()')
        self.assertEqual(self.result(), .25)
        self.p.evaluate('importExample()')
        self.assertEqual(self.server.starts, 2)
        self.p.evaluate('start()')
        expect(self.d.locator('pre')).to_have_text('return 0.75;')
        self.confirm()
        self.assertEqual(self.result(), .75)
        self.p.evaluate("s.parameters.source='return 0.25;';start()")
        self.assertEqual(self.result(), .25)
        self.p.evaluate("s.parameters.source='return 0.25; ';start()")
        self.confirm(False)
        self.assertIn('not approved', self.result())

    def test_snapshot_and_project_change(self):
        self.p.evaluate('start()')
        expect(self.d).to_be_visible()
        self.p.evaluate('importExample()')
        self.confirm()
        self.assertEqual(self.result(), .25)
        self.p.evaluate('start()')
        expect(self.d).to_be_visible()
        self.p.evaluate('reset()')
        expect(self.d).to_have_count(0)
        self.assertEqual(self.server.starts, 1)
        self.p.evaluate('start()')
        self.confirm(False)
        self.assertIn('not approved', self.result())

    def test_detached_and_group(self):
        self.p.evaluate("g.connections=[edge('n','o')];start()")
        self.assertIsInstance(self.result(), float)
        self.assertEqual(self.server.starts, 0)
        self.p.evaluate("""async ()=>{
          const {editorState}=await import('/src/editor/app/state.js');
          editorState.groups=[{id:'grp',nodes:[s],connections:[],
            inputs:[{id:'heightmap',to:{node:'s',input:'heightmap'}}],
            outputs:[{id:'heightmap',from:{node:'s',output:'heightmap'}}]}];
          g.nodes[1]={id:'instance',type:'group',groupId:'grp',parameters:{}};
          g.connections=[edge('n','instance'),edge('instance','o')];start()
        }""")
        expect(self.d.locator('summary')).to_contain_text('instance/s')
        self.confirm()
        self.assertEqual(self.result(), .25)

    def test_export_and_preview_share_only_matching_code(self):
        self.p.evaluate('doExport()')
        with self.p.expect_download() as download:
            self.confirm()
        self.assertTrue(download.value.suggested_filename.endswith('.zip'))
        self.p.evaluate('start()')
        self.assertEqual(self.result(), .25)
        self.p.evaluate('importExample();doExport()')
        self.confirm(False)
        self.p.wait_for_function('window.exportDone')
        expect(self.p.locator('#graph-status')).to_contain_text('not approved')
        self.assertEqual(self.server.starts, 2)

    def test_changed_request_replaces_pending(self):
        self.p.evaluate('start()')
        expect(self.d).to_be_visible()
        self.p.evaluate('importExample();start()')
        expect(self.d.locator('pre')).to_have_text('return 0.75;')
        self.confirm()
        self.assertEqual(self.result(), .75)
        self.assertEqual(self.server.starts, 1)

    def test_parallel_and_duplicate_nodes(self):
        self.p.evaluate('window.first=ask([s,s]);void 0')
        expect(self.d.locator('summary')).to_have_count(1)
        self.p.evaluate("window.nextAsk=ask([{...s,id:'copy'}]);void 0")
        self.confirm()
        self.assertTrue(self.p.evaluate('first'))
        expect(self.d.locator('summary')).to_contain_text('copy')
        self.confirm(False)
        self.assertFalse(self.p.evaluate('nextAsk'))

    def test_no_web_crypto_grants_only_one_run(self):
        self.p.evaluate("Object.defineProperty(window,'crypto',{value:undefined});start()")
        expect(self.d).to_contain_text('this run only')
        self.confirm()
        self.assertEqual(self.result(), .25)
        self.p.evaluate('start()')
        self.confirm(False)
        self.assertIn('not approved', self.result())

    def test_batch_keeps_regular_job_on_worker_after_denial(self):
        self.p.evaluate("""()=>{
          const plain={nodes:[g.nodes[0],g.nodes[2]],connections:[edge('n','o')]};
          window.batch=null;
          dispatch([{graph:g,outputNodeId:'o',key:'script'},{graph:plain,outputNodeId:'o',key:'plain'}],
            ([a,b],worker)=>window.batch=[a.error,b.result.data.length,worker]);
        }""")
        self.confirm(False)
        self.p.wait_for_function('window.batch != null')
        self.assertEqual(self.p.evaluate('window.batch'),['Script execution was not approved.',1024,True])
        self.assertEqual(self.server.starts,0)

    def test_cache_ignores_scripts_and_consumers(self):
        self.p.evaluate("""()=>{
          g.nodes.push({id:'m',type:'mirror',parameters:{axis:'Horizontal'}});
          g.connections=[edge('n','s'),edge('s','m'),edge('m','o')];
          s.parameters.source='return params.gain;';
          window.sample=gain=>{
            s.parameters.params={gain};
            window.metric=null;
            dispatch([{graph:g,outputNodeId:'o',key:'script'}],([a],worker)=>{
              window.metric=[a.result.data[0],worker,a.cacheDiagnostics.hits,a.cacheDiagnostics.misses];
            });
          };
          sample(0.25)
        }""")
        self.confirm()
        self.p.wait_for_function('window.metric != null')
        first=self.p.evaluate('window.metric')
        self.p.evaluate('sample(0.75)')
        self.p.wait_for_function('window.metric != null')
        second=self.p.evaluate('window.metric')
        self.assertEqual(first[:2],[.25,True])
        self.assertEqual(second[:2],[.75,True])
        self.assertGreater(second[2],first[2])
        self.assertEqual(second[3],first[3])
        self.assertEqual(self.server.starts,2)

    def test_supersede_running_worker(self):
        self.p.evaluate("""()=>{
          window.stale=0;
          g.nodes[0].parameters.resolution=2048;
          dispatch([{graph:g,outputNodeId:'o',key:'old'}],()=>window.stale++);
        }""")
        self.confirm()
        for _ in range(300):
            if self.server.starts: break
            self.p.wait_for_timeout(20)
        self.assertEqual(self.server.starts,1)
        self.p.evaluate('g.nodes[0].parameters.resolution=32; start()')
        self.assertEqual(self.result(),.25)
        self.assertEqual(self.p.evaluate('window.stale'),0)
        self.assertEqual(self.server.starts,2)

if __name__ == '__main__':
    unittest.main()
