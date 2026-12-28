"""Real local Chromium/WASM file chooser + save/open smoke. Supply Game root
and a valid .hannesworld from the R45 Godot round-trip fixture."""
import functools, json, os, pathlib, sys, tempfile, threading, zipfile
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from serve_local import StudioHandler

game=pathlib.Path(sys.argv[1]).resolve(); source=pathlib.Path(sys.argv[2]).resolve()
handler=functools.partial(StudioHandler,studio_root=ROOT,game_root=game)
server=ThreadingHTTPServer(('127.0.0.1',0),handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
try:
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as td:
        browser=pw.chromium.launch(executable_path=os.environ.get("HANNES_CHROMIUM_PATH", "/usr/bin/chromium"), args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        context=browser.new_context(viewport={'width':1500,'height':900},accept_downloads=True)
        context.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url) else route.abort())
        p=context.new_page(); errors=[]
        p.on('pageerror',lambda error:errors.append(str(error)))
        p.on('console',lambda msg:print('BROWSER',msg.type,msg.text,flush=True) if msg.type in ('error','warning') else None)
        p.goto(url)
        p.locator('#hannes-startup-enter').click(timeout=30000)
        expect(p.locator('#graph-stage')).to_be_visible(timeout=30000)
        p.locator('#quick-blank').click()
        p.evaluate("""async()=>{const {editorState:s}=await import('/src/editor/app/state.js');window.__graph=()=>JSON.stringify(s.graph);}""")
        before=p.evaluate('__graph()')
        def open_world(file):
            p.locator('#project-actions-menu summary').click()
            expect(p.locator('#open-game-world')).to_be_visible(timeout=15000)
            with p.expect_file_chooser(timeout=5000) as chooser:p.locator('#open-game-world').click()
            chooser.value.set_files(str(file))
            view=p.locator('#hannes-play-view')
            p.wait_for_function("['playing','error'].includes(document.querySelector('#hannes-play-view')?.dataset.phase)",timeout=120000)
            assert view.get_attribute('data-phase')=='playing',view.inner_text()
            expect(p.get_by_role('button',name='Save Game World…')).to_be_enabled()
            assert int(view.get_attribute('data-chunks'))>0
            assert p.evaluate('__graph()')==before
            print('PASS browser loaded real WebAssembly world',view.get_attribute('data-chunks'),flush=True)
        open_world(source)
        with p.expect_download(timeout=120000) as download:p.get_by_role('button',name='Save Game World…').click()
        downloaded=pathlib.Path(td)/download.value.suggested_filename
        download.value.save_as(downloaded)
        assert downloaded.suffix=='.hannesworld'
        with zipfile.ZipFile(downloaded) as z, zipfile.ZipFile(source) as original:
            assert z.testzip() is None
            assert z.read('world.zip')==original.read('world.zip')
            assert json.loads(z.read('settings.json'))==json.loads(original.read('settings.json'))
            print('PASS actual browser download preserves all saved-world metadata',flush=True)
        p.get_by_role('button',name='Return to Studio').click()
        expect(p.locator('#hannes-play-view')).to_have_count(0)
        assert p.evaluate('__graph()')==before
        open_world(downloaded)
        p.get_by_role('button',name='Return to Studio').click()
        assert p.evaluate('__graph()')==before and not errors,errors
        print('R18 REAL BROWSER SAVED WORLD: PASS',flush=True)
        context.close();browser.close()
finally:
    server.shutdown();server.server_close()
