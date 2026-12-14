"""Loopback-only tests of the shipped script client, worker and embedded WebAssembly."""
import functools
import os
import threading
import unittest
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from naming_browser import ROOT, Handler

class PolicyHandler(Handler):
    def end_headers(self):
        if self.path.endswith('/script-heightmap-worker.js'):
            self.send_header('Cache-Control', 'no-store')
            policy = "script-src 'self'" if self.server.block_wasm else "script-src 'self' 'wasm-unsafe-eval'"
            self.send_header('Content-Security-Policy', policy)
        super().end_headers()

class Isolation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        server = cls.server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(PolicyHandler, directory=str(ROOT)))
        cls.addClassCleanup(server.server_close)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.shutdown)
        cls.url = f'http://127.0.0.1:{server.server_port}/'
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=os.environ.get('HANNES_CHROMIUM_PATH'),
            args=['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.server.block_wasm = False
        p = self.p = self.browser.new_page()
        self.addCleanup(p.close)
        p.goto(self.url+'docs/PRIVACY.html')
        p.evaluate("""async ()=>{
          const {executeScriptHeightmap}=await import('/src/engine/script/script-heightmap-client.js');
          window.field=n=>({width:n,height:n,data:new Float32Array(n*n).fill(.25)});
          window.run=(source,options={},params={},n=16)=>executeScriptHeightmap(field(n),source,params,options);
          window.errorOf=async task=>{try{await task;return 'unexpected success'}catch(e){return e.name+': '+e.message}};
        }""")

    def test_guest_surface_and_synthetic_storage(self):
        events=[]
        self.p.on('request',lambda r: events.append(r.url))
        flags=self.p.evaluate("""async ()=>{
          const db=await new Promise((ok,fail)=>{
            const r=indexedDB.open('hannes-r2-synthetic',1);
            r.onupgradeneeded=()=>{for(const t of ['assets','drafts'])r.result.createObjectStore(t)};
            r.onsuccess=()=>ok(r.result);r.onerror=fail
          });
          const tx=db.transaction(['assets','drafts'],'readwrite');
          for(const t of ['assets','drafts'])tx.objectStore(t).put('fixture','sample');
          await new Promise((ok,fail)=>{tx.oncomplete=ok;tx.onabort=fail});
          const names=['fetch','XMLHttpRequest','WebSocket','EventSource','indexedDB','localStorage',
            'sessionStorage','caches','navigator','document','postMessage','importScripts','Worker',
            'BroadcastChannel','WebAssembly','process','require','std','os','self','location'];
          const result=await run('return Number('+JSON.stringify(names)+'.some(k => typeof globalThis[k] !== "undefined"));');
          const markers=await Promise.all(['assets','drafts'].map(t=>new Promise((ok,fail)=>{
            const r=db.transaction(t).objectStore(t).get('sample');r.onsuccess=()=>ok(r.result);r.onerror=fail
          })));
          db.close();
          return [result.data.every(x=>x===0),markers];
        }""")
        self.assertEqual(flags,[True,['fixture','fixture']])
        for url in events:
            self.assertTrue(url.startswith(self.url),url)
            self.assertIn(url[len(self.url):],['src/engine/script/script-heightmap-worker.js',
                'src/engine/script/script-outputs.js','vendor/quickjs/runtime.js'])

    def test_fresh_guest_and_inputs(self):
        self.assertEqual(self.p.evaluate("""async ()=>{
          const a=await run('globalThis.auditMarker=1; const equal=params.last===inputs; params.last=inputs; return Number(equal);');
          const b=await run('return Number(typeof globalThis.auditMarker === "undefined");');
          return [a.data.every(v=>v===0),b.data.every(v=>v===1)]
        }"""),[True,True])

    def test_inputs_outputs_and_control_values(self):
        self.assertEqual(self.p.evaluate("""async ()=>{
          const r=await run('return {heightmap:height+inputs.a*params.gain, mask:params.enabled?3:-1}',
            {extraFields:{a:field(16)},outputPorts:[{id:'script-out-m',name:'mask',kind:'mask'}]},
            {gain:2,enabled:true});
          return [r.heightmap.data[0],r['script-out-m'].data[0]]
        }"""),[.75,1])

    def test_invalid_results_and_syntax(self):
        for source in ['return NaN;','return 1e100;','return {};','return (','throw new Error("test");']:
            with self.subTest(source=source):
                self.assertNotEqual(self.p.evaluate('s=>errorOf(run(s))',source),'unexpected success')

    def test_blocked_wasm_fails_closed(self):
        self.server.block_wasm=True
        result=self.p.evaluate("""()=>errorOf(run('return 1;'))""")
        self.assertIn('Isolated script engine unavailable',result)

    def test_policy_change_after_compilation(self):
        self.assertEqual(self.p.evaluate("async ()=> (await run('return 1;')).data[0]"),1)
        self.server.block_wasm=True
        self.assertIn('Isolated script engine unavailable',self.p.evaluate("()=>errorOf(run('return 1;'))"))

    def test_timeout_budget(self):
        self.assertEqual(self.p.evaluate("""async ()=>{
          const {scriptTimeoutMs}=await import('/src/engine/script/script-heightmap-client.js');
          return [256,512,1024,1536,2048,4096].map(n=>scriptTimeoutMs(n*n))
        }"""),[2000,2000,2000,4500,8000,8000])

    def test_abort_timeout_and_recovery(self):
        result=self.p.evaluate("""async ()=>{
          const c=new AbortController();
          const job=errorOf(run('return height;',{signal:c.signal}));
          c.abort();
          const timed=await errorOf(run('return x;',{timeoutMs:1}, {}, 512));
          return [await job,timed,(await run('return height;')).data[0]]
        }""")
        self.assertIn('AbortError',result[0])
        self.assertIn('timed out',result[1])
        self.assertEqual(result[2],.25)

    def test_all_library_examples(self):
        examples=self.p.evaluate("""async ()=>{
          const {scriptExamples}=await import('/src/editor/properties/script/script-examples.js');
          const checked=[];
          for(const e of scriptExamples){
            const ports=e.parameters?.scriptOutputs||[];
            const result=await run(e.source,{outputPorts:ports,extraFields:{terrainB:field(64)}},{gain:.5},64);
            const fields=ports.length?Object.values(result):[result];
            if(fields.length!==ports.length+1||fields.some(f=>f.data.length!==4096||!f.data.every(Number.isFinite)))
              throw Error(e.title);
            checked.push(e.title);
          }
          return checked;
        }""")
        self.assertEqual(len(examples),30)

if __name__ == '__main__':
    unittest.main()
