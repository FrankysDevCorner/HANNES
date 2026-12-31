"""Combined Studio/Game browser integration test (separate installation required)."""
import unittest
from playwright.sync_api import expect
import os
import browser_smoke
from smoke.base import ROOT
from serve_local import game_root_for

class GameBrowser(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not (game_root_for(ROOT)/'web-runtime/runtime.json').is_file():
            raise RuntimeError('Install the separate Game Developer package or set HANNES_GAME_ROOT before running the integration suite.')
        browser_smoke.BrowserSmoke.setUpClass.__func__(cls)

    game = 'installed'
    setUp = browser_smoke.BrowserSmoke.setUp
    tearDown = browser_smoke.BrowserSmoke.tearDown

    def test_play_world_browser_workflow(self):
        p=self.page
        p.click('#quick-blank')
        play=p.locator('#play-world')
        guide=p.locator('#play-world-guide')
        action=p.locator('#play-world-action')
        expect(play).to_be_visible(timeout=10000)
        expect(play).to_be_disabled()
        expect(action).to_have_text('Add Terrain Output')
        action.click()
        expect(guide).to_contain_text('Connect a heightmap')
        expect(action).to_have_text('Show node')
        action.click()
        expect(p.locator('#hannes-play-view')).to_have_count(0)
        expect(p.locator('#main-output-select option')).to_have_count(1)
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const source=createNode('math-expression',10,40);
          const veg=createNode('vegetation',150,40);
          const out=s.graph.nodes.find(n=>n.type==='output').id;
          s.graph.nodes.find(n=>n.id===out).title='Forest';
          Object.assign(s.graph.nodes.find(n=>n.id===source).parameters,{expression:'0.4',resolution:128});
          Object.assign(s.graph.nodes.find(n=>n.id===veg).parameters,{startArea:'Entire terrain',density:100,seed:42});
          connect(source,'heightmap',veg,'heightmap');connect(veg,'heightmap',out,'heightmap');
          window.playOutputReady=()=>s.selectedMainOutputId===out;
          window.playGraph=()=>JSON.stringify(s.graph);
        }""")
        p.wait_for_function('()=>playOutputReady()')
        expect(play).to_be_enabled()
        expect(guide).to_be_hidden()
        expect(play).to_have_attribute('title','Play World · Forest')
        empty=p.evaluate('''async()=>{
          const {createNode}=await import('/src/editor/graph/model.js');
          return createNode('terrain-output-simple',500,240);
        }''')
        expect(play).to_be_disabled()
        expect(p.locator('#main-output-select')).to_have_value(empty)
        expect(action).to_have_text('Use Forest')
        before=p.evaluate('playGraph()')
        action.click()
        expect(play).to_be_enabled()
        expect(guide).to_be_hidden()
        expect(p.locator('#hannes-play-view')).to_have_count(0)
        self.assertEqual(p.evaluate('playGraph()'),before)
        p.click('#play-world')
        view=p.locator('#hannes-play-view')
        expect(view).to_be_visible()
        expect(p.get_by_role('dialog',name='Play World settings')).to_have_count(0)
        expect(view).to_have_attribute('data-phase','playing',timeout=180000)
        expect(view).to_have_attribute('data-chunks','64')
        self.assertGreater(int(view.get_attribute('data-trees')),0)
        expect(view.get_by_role('button',name='Game menu')).to_have_count(0)
        expect(p.locator('#hannes-mascot')).to_be_hidden()
        export_button=view.get_by_role('button',name='Export Godot Project…')
        expect(export_button).to_be_enabled()
        with p.expect_download(timeout=180000) as download_info:
            export_button.click()
        from zipfile import ZipFile
        with ZipFile(download_info.value.path()) as archive:
            self.assertIn('project.godot',archive.namelist())
            self.assertIn('world.scn',archive.namelist())
        expect(p.locator('#graph-status')).to_contain_text('Now playing: World')
        if os.environ.get('HANNES_WEB_PLAY_SCREENSHOT'):
            p.screenshot(path=os.environ['HANNES_WEB_PLAY_SCREENSHOT'])
        view.get_by_role('button',name='Return to Studio').click()
        expect(view).to_have_count(0)
        expect(p.locator('#graph-status')).to_contain_text('Returned to Studio.')
        self.assertEqual(p.evaluate('playGraph()'),before)
        p.click('#play-world')
        expect(view).to_have_attribute('data-phase','playing',timeout=180000)
        expect(view).to_have_attribute('data-chunks','64')
        view.get_by_role('button',name='Return to Studio').click()
        expect(view).to_have_count(0)
        self.assertEqual(p.evaluate('playGraph()'),before)


if __name__ == '__main__':
    unittest.main(verbosity=2)
