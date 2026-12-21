"""Required editor smoke checks. Run with Playwright installed."""
import functools
import json
import os
import threading
import unittest
from zipfile import ZipFile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(os.environ.get("HANNES_DISTRIBUTION_ROOT", Path(__file__).resolve().parents[1])).resolve()

class BrowserSmoke(unittest.TestCase):
    def test_polish_modal_escape_focus_and_project_guard(self):
        p=self.page
        search=p.locator('#node-palette-search')
        search.fill('noise')
        search.press('Enter')
        node=p.locator('#nodes-layer > .graph-node').first
        expect(node).to_be_visible()
        search.fill('terrain')
        node.locator('.node-head').click()
        expect(p.locator('#graph-stage')).to_be_focused()
        p.keyboard.press('Backspace')
        expect(p.locator('#nodes-layer > .graph-node')).to_have_count(0)
        expect(search).to_have_value('terrain')
        p.click('#undo-action')
        expect(p.locator('#nodes-layer > .graph-node')).to_have_count(1)
        p.click('#maximize-editor')
        p.click('#toggle-node-palette')
        library=p.locator('#hannes-library-modal')
        expect(library).to_be_visible()
        # A text-selection drag that ends outside the library is not a backdrop click.
        field=library.locator('#hannes-library-search')
        field.fill('test')
        bounds=field.bounding_box()
        p.mouse.move(bounds['x']+8,bounds['y']+bounds['height']/2)
        p.mouse.down()
        p.mouse.move(2,2,steps=5)
        p.mouse.up()
        expect(library).to_be_visible()
        p.evaluate("async()=>{const {openTemplateDialog}=await import('/src/editor/library/dialogs/custom-node-dialog.js');openTemplateDialog()}")
        custom=p.locator('#hannes-template-modal')
        expect(custom).to_be_visible()
        p.keyboard.press('Escape')
        expect(custom).to_be_hidden()
        expect(library).to_be_visible()
        p.keyboard.press('Escape')
        expect(library).to_be_hidden()
        expect(p.locator('main')).to_have_class(__import__('re').compile('editor-maximized'))
        expect(p.locator('#toggle-node-palette')).to_be_focused()
        p.keyboard.press('Escape')
        expect(p.locator('main')).not_to_have_class(__import__('re').compile('editor-maximized'))
        self.assertTrue(p.evaluate("()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true}))"))
        source=ROOT/'projects/prototypes/settlement-layout/HANNES-Settlement-Layout-Example.json'
        p.set_input_files('#project-file',str(source))
        confirm=p.get_by_role('dialog',name='Replace project')
        confirm.get_by_role('button',name='Cancel',exact=True).click()
        expect(p.locator('#nodes-layer > .graph-node')).to_have_count(1)
        expect(p.locator('#undo-action')).to_be_enabled()
        p.set_input_files('#project-file',str(source))
        confirm.get_by_role('button',name='Replace',exact=True).click()
        expect(p.locator('#nodes-layer > .graph-node')).to_have_count(5)
        expect(p.locator('#undo-action')).to_be_disabled()
        self.assertTrue(p.evaluate("()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))"))

    def test_polish_save_focused_parameter(self):
        p=self.page
        p.click('#quick-blank')
        p.evaluate("""async()=>{const {createNode}=await import('/src/editor/graph/model.js');
            const {select}=await import('/src/editor/graph/selection.js'); select(createNode('noise',100,100));}""")
        seed=p.locator('#inspector-field-seed')
        seed.fill('204')
        seed.press('Tab')
        # Dispatch the shortcut within the very same input event, before any
        # idle/debounce commit can run. This reproduces the R1 race reliably.
        seed.evaluate("""el=>el.addEventListener('input',()=>el.dispatchEvent(
            new KeyboardEvent('keydown',{key:'s',ctrlKey:true,bubbles:true,cancelable:true})),{once:true})""")
        with p.expect_download(timeout=60000) as downloaded:
            seed.fill('777')
        project=json.loads(downloaded.value.path().read_text(encoding='utf-8'))
        self.assertEqual(project['graph']['nodes'][0]['parameters']['seed'],777)
        expect(seed).to_be_focused()
        seed.fill('778')
        with p.expect_download(timeout=60000) as downloaded:
            p.keyboard.press('Control+s')
        project=json.loads(downloaded.value.path().read_text(encoding='utf-8'))
        self.assertEqual(project['graph']['nodes'][0]['parameters']['seed'],778)

    def test_polish_escape_focused_studio_draft(self):
        p=self.page
        p.click('#quick-blank')
        for node_type, launcher, title, label in [
            ('height-material-layers','Open Material Studio','Material Studio','Name'),
            ('biome-designer','Open Biome Studio','Biome Studio','Biome name'),
        ]:
            p.evaluate("""async type=>{const {createNode}=await import('/src/editor/graph/model.js');
                const {select}=await import('/src/editor/graph/selection.js'); select(createNode(type,300,100));}""",node_type)
            p.get_by_role('button',name=launcher,exact=True).click()
            dialog=p.get_by_role('dialog',name=title,exact=True)
            name=dialog.get_by_label(label,exact=True)
            name.fill('Uncommitted terrain layer')
            expect(name).to_be_focused()
            p.keyboard.press('Escape')
            warning=p.get_by_role('dialog',name='Discard changes?')
            expect(warning).to_be_visible()
            warning.get_by_role('button',name='Cancel',exact=True).click()
            expect(dialog).to_be_visible()
            expect(name).to_have_value('Uncommitted terrain layer')
            expect(dialog.locator('.biome-choice-list')).to_contain_text('Uncommitted terrain layer')
            p.keyboard.press('Control+s')
            expect(dialog.locator('.hannes-window-feedback')).to_contain_text('Finish or close')
            p.keyboard.press('Escape')
            warning.get_by_role('button',name='Discard',exact=True).click()
            expect(dialog).to_be_hidden()
            p.get_by_role('button',name=launcher,exact=True).click()
            expect(dialog.get_by_label(label,exact=True)).not_to_have_value('Uncommitted terrain layer')
            p.keyboard.press('Escape')
            expect(dialog).to_be_hidden()

    def test_polish_library_search_and_error_feedback(self):
        p=self.page
        p.click('#toggle-node-palette')
        library=p.locator('#hannes-library-modal')
        category=library.locator('#hannes-library-category')
        expect(category).to_have_value('Game Worlds')
        search=library.locator('#hannes-library-search')
        level=library.locator('#hannes-library-level')
        level.select_option('Beginner')
        search.fill('Emerald')
        expect(category).to_have_value('')
        expect(level).to_have_value('')
        expect(library.locator('.library-entry').filter(has_text='Emerald')).not_to_have_count(0)
        category.select_option('Mountains')
        level.select_option('Intermediate')
        search.fill('Emerald V')
        expect(category).to_have_value('Mountains')
        expect(level).to_have_value('Intermediate')
        search.fill('')
        expect(category).to_have_value('Mountains')
        expect(level).to_have_value('Intermediate')
        search.fill('Emerald')
        expect(category).to_have_value('')
        expect(level).to_have_value('')
        p.click('#hannes-library-custom')
        p.set_input_files('#library-file',{'name':'invalid.json','mimeType':'application/json','buffer':b'not JSON'})
        expect(library.locator('.hannes-window-feedback')).to_contain_text('Library import failed')
        expect(library.locator('.hannes-window-feedback')).to_be_visible()

    def test_polish_visible_window_order(self):
        p=self.page
        p.click('#quick-blank')
        p.evaluate("""async()=>{const {createNode}=await import('/src/editor/graph/model.js');
            const {select}=await import('/src/editor/graph/selection.js'); select(createNode('height-material-layers',300,100));}""")
        p.click('#node-handbook-open')
        handbook=p.locator('#hannes-node-handbook')
        expect(handbook).to_be_visible()
        p.get_by_role('button',name='Open Material Studio',exact=True).click()
        studio=p.get_by_role('dialog',name='Material Studio',exact=True)
        expect(studio).to_be_visible()
        # Verify the actual painted order, including an overlapping point.
        self.assertTrue(handbook.evaluate("""el=>{
          const a=el.getBoundingClientRect(), b=document.querySelector('.material-studio-dialog').getBoundingClientRect();
          const left=Math.max(a.left,b.left),right=Math.min(a.right,b.right);
          const top=Math.max(a.top,b.top),bottom=Math.min(a.bottom,b.bottom);
          return right>left && bottom>top && el.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2));
        }"""))
        name=studio.get_by_label('Name',exact=True)
        name.fill('Keep this draft')
        p.keyboard.press('Escape')
        expect(handbook).to_be_hidden()
        expect(studio).to_be_visible()
        expect(name).to_have_value('Keep this draft')
        expect(name).to_be_focused()
        p.keyboard.press('Escape')
        confirm=p.get_by_role('dialog',name='Discard changes?')
        expect(confirm).to_be_visible()
        confirm.get_by_role('button',name='Cancel',exact=True).click()
        expect(name).to_have_value('Keep this draft')
        p.keyboard.press('Escape')
        confirm.get_by_role('button',name='Discard',exact=True).click()
        expect(studio).to_be_hidden()

    def test_polish_group_default_name(self):
        p=self.page
        p.click('#quick-blank')
        p.evaluate("""async()=>{const {createNode}=await import('/src/editor/graph/model.js');
            const {select,toggleSelection}=await import('/src/editor/graph/selection.js');
            const a=createNode('noise',100,100),b=createNode('noise',350,100); select(a); toggleSelection(b);}""")
        node=p.locator('.graph-node.selected').first
        node.dispatch_event('contextmenu',{'button':2,'clientX':430,'clientY':250})
        p.locator('#node-context-menu [data-action-id="group.create"]').click()
        dialog=p.get_by_role('dialog',name='Create Group')
        expect(dialog.get_by_label('Name',exact=True)).to_have_value('Group 1')
        dialog.get_by_role('button',name='Create',exact=True).click()
        expect(dialog).to_be_hidden()
        expect(p.locator('.graph-node')).to_have_count(1)
        expect(p.locator('.graph-node')).to_contain_text('Group 1')

    def test_polish_nonmodal_escape_and_focus(self):
        p=self.page
        p.click('#quick-blank')
        p.evaluate("""async()=>{const {createNode}=await import('/src/editor/graph/model.js');
            const {select}=await import('/src/editor/graph/selection.js'); select(createNode('noise',100,100));}""")
        p.click('#maximize-editor')
        main=p.locator('main')
        node=p.locator('.graph-node[data-id]').first
        node.dispatch_event('contextmenu',{'button':2,'clientX':400,'clientY':250})
        menu=p.locator('#node-context-menu')
        expect(menu).to_be_visible()
        p.keyboard.press('Escape')
        expect(menu).to_be_hidden()
        expect(main).to_have_class(__import__('re').compile('editor-maximized'))
        node.dispatch_event('contextmenu',{'button':2,'clientX':400,'clientY':250})
        menu.locator('[data-action-id="node.handbook"]').click()
        handbook=p.locator('#hannes-node-handbook')
        expect(handbook).to_be_visible()
        p.keyboard.press('Escape')
        expect(handbook).to_be_hidden()
        expect(main).to_have_class(__import__('re').compile('editor-maximized'))
        expect(p.locator('#graph-stage')).to_be_focused()
        p.keyboard.press('Escape')
        expect(main).not_to_have_class(__import__('re').compile('editor-maximized'))
        toolbar=p.locator('#node-handbook-open')
        toolbar.click()
        expect(handbook).to_be_visible()
        toolbar.click()
        expect(handbook).to_be_hidden()
        expect(toolbar).to_be_focused()
        toolbar.click()
        # The reader is movable; slide it away from the node instead of
        # bypassing hit testing with a forced click through the reader.
        header=handbook.locator('header').bounding_box()
        p.mouse.move(header['x']+30,header['y']+12)
        p.mouse.down()
        p.mouse.move(header['x']+650,header['y']+12,steps=8)
        p.mouse.up()
        node.locator('.node-head').click()
        expect(handbook).to_be_visible()
        p.keyboard.press('Delete')
        expect(p.locator('.graph-node[data-id]')).to_have_count(0)
        expect(handbook).to_be_visible()
        p.keyboard.press('Escape')
        expect(handbook).to_be_hidden()

    def test_polish_context_menu_window_order(self):
        p=self.page
        p.click('#quick-blank')
        p.click('#maximize-editor')
        p.click('#node-handbook-open')
        handbook=p.locator('#hannes-node-handbook')
        expect(handbook).to_be_visible()
        menu=p.locator('#node-context-menu')
        # Right-click an exposed part of the graph immediately left of the
        # reader, so the resulting context menu overlaps the reader.
        point=handbook.evaluate("""el=>{
          const a=el.getBoundingClientRect(), stage=document.querySelector('#graph-stage');
          for(let x=a.left-12;x>=a.left-100;x-=12) {
            for(let y=a.top+60;y<a.bottom-60;y+=24) {
              const hit=document.elementFromPoint(x,y);
              if(stage.contains(hit) && !hit.closest('button,input,select')) return {x,y};
            }
          }
          return null;
        }""")
        self.assertIsNotNone(point,'Expected an exposed area of the graph')
        p.mouse.click(point['x'],point['y'],button='right')
        expect(menu).to_be_visible()
        self.assertTrue(menu.evaluate("""el=>{
          const a=el.getBoundingClientRect(), b=document.querySelector('#hannes-node-handbook').getBoundingClientRect();
          const left=Math.max(a.left,b.left),right=Math.min(a.right,b.right);
          const top=Math.max(a.top,b.top),bottom=Math.min(a.bottom,b.bottom);
          return right>left && bottom>top && el.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2));
        }"""),'Context menu must be painted above the reader')
        p.keyboard.press('Escape')
        expect(menu).to_be_hidden()
        expect(handbook).to_be_visible()
        p.keyboard.press('Escape')
        expect(handbook).to_be_hidden()
        expect(p.locator('main')).to_have_class(__import__('re').compile('editor-maximized'))
        # Keyboard activation does not produce the usual outside pointerdown.
        p.mouse.click(point['x'],point['y'],button='right')
        expect(menu).to_be_visible()
        p.locator('#toggle-node-palette').press('Enter')
        library=p.locator('#hannes-library-modal')
        expect(library).to_be_visible()
        expect(menu).to_be_hidden()
        p.keyboard.press('Escape')
        expect(library).to_be_hidden()
        expect(menu).to_be_hidden()

    def test_polish_native_escape_keydown_fallback(self):
        p=self.page
        p.click('#quick-blank')
        p.click('#toggle-node-palette')
        p.click('#hannes-library-assets')
        p.get_by_role('button',name='Assemble PBR Set',exact=True).click()
        dialog=p.get_by_role('dialog',name='PBR Asset Editor')
        name=dialog.get_by_label('Material name',exact=True)
        name.fill('Keep draft')
        warning=p.get_by_role('dialog',name='Discard changes?')
        # A composing or repeating key must not start a discard confirmation.
        name.dispatch_event('keydown',{'key':'Escape','isComposing':True,'bubbles':True,'cancelable':True})
        expect(warning).to_be_hidden()
        name.dispatch_event('keydown',{'key':'Escape','repeat':True,'bubbles':True,'cancelable':True})
        expect(warning).to_be_hidden()
        # Synthetic keydown deliberately does not trigger native dialog cancel:
        # this directly exercises the new fallback.
        name.dispatch_event('keydown',{'key':'Escape','bubbles':True,'cancelable':True})
        expect(warning).to_be_visible()
        expect(warning).to_have_count(1)
        p.keyboard.press('Escape')
        expect(warning).to_be_hidden()
        expect(dialog).to_be_visible()
        expect(name).to_have_value('Keep draft')
        expect(name).to_be_focused()
        p.keyboard.press('Escape')
        expect(warning).to_be_visible()
        # A browser may deliver the next key before the asynchronous native
        # close event. Exercise that ordering without depending on timing.
        name.evaluate("""async field=>{
          const warning=document.querySelector('dialog[open][aria-label="Discard changes?"]');
          [...warning.querySelectorAll('button')].find(button=>button.textContent==='Cancel').click();
          for(let i=0;i<8;i++) await Promise.resolve();
          field.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
        }""")
        expect(warning).to_be_visible()
        warning.get_by_role('button',name='Discard',exact=True).click()
        expect(dialog).to_be_hidden()
        expect(p.locator('#hannes-library-modal')).to_be_visible()

    def test_polish_native_asset_drafts(self):
        p=self.page
        p.click('#toggle-node-palette')
        p.click('#hannes-library-assets')
        for action,title,label in [('Assemble PBR Set','PBR Asset Editor','Material name'),
                                   ('Generate Texture','Texture Generator','Name')]:
            p.get_by_role('button',name=action,exact=True).click()
            dialog=p.get_by_role('dialog',name=title,exact=True)
            expect(dialog).to_be_visible()
            dialog.get_by_label(label,exact=True).fill('Unsaved asset')
            p.keyboard.press('Escape')
            confirmation=p.get_by_role('dialog',name='Discard changes?')
            expect(confirmation).to_be_visible()
            confirmation.get_by_role('button',name='Cancel',exact=True).click()
            expect(dialog.get_by_label(label,exact=True)).to_have_value('Unsaved asset')
            p.keyboard.press('Escape')
            confirmation.get_by_role('button',name='Discard',exact=True).click()
            expect(dialog).to_be_hidden()
            expect(p.locator('#hannes-library-modal')).to_be_visible()

    def test_polish_appearance_and_wizard_focus(self):
        p=self.page
        p.click('#quick-blank')
        p.evaluate("""async()=>{const {createNode}=await import('/src/editor/graph/model.js');
            const {select}=await import('/src/editor/graph/selection.js'); select(createNode('noise',100,100));}""")
        node=p.locator('.graph-node[data-id]').first
        node.dispatch_event('contextmenu',{'button':2,'clientX':430,'clientY':250})
        p.locator('#node-context-menu [data-action-id="node.appearance"]').click()
        appearance=p.get_by_role('dialog',name='Node Appearance')
        appearance.locator('.appearance-swatches button').last.click()
        p.keyboard.press('Escape')
        warning=p.get_by_role('dialog',name='Discard changes?')
        expect(warning).to_be_visible()
        warning.get_by_role('button',name='Cancel',exact=True).click()
        expect(appearance.locator('input[name=custom]')).to_be_checked()
        p.keyboard.press('Escape')
        warning.get_by_role('button',name='Discard',exact=True).click()
        expect(appearance).to_be_hidden()
        project=p.locator('#project-actions-menu summary')
        project.click()
        expect(p.locator('#import-portable-project')).to_have_text('Open Portable Project')
        p.click('#new-project')
        wizard=p.get_by_role('dialog',name='Terrain Wizard')
        expect(wizard).to_be_visible()
        wizard.get_by_role('button',name='Empty project',exact=True).click()
        replace=p.get_by_role('dialog',name='Replace graph')
        expect(replace).to_be_visible()
        replace.get_by_role('button',name='Cancel',exact=True).click()
        expect(wizard).to_be_visible()
        expect(p.locator('.graph-node[data-id]')).to_have_count(1)
        wizard.get_by_role('button',name='Next',exact=True).click()
        p.locator('#wizard-seed').fill('12345')
        p.keyboard.press('Escape')
        expect(warning).to_be_visible()
        warning.get_by_role('button',name='Cancel',exact=True).click()
        expect(p.locator('#wizard-seed')).to_have_value('12345')
        p.keyboard.press('Escape')
        warning.get_by_role('button',name='Discard',exact=True).click()
        expect(wizard).to_be_hidden()
        expect(project).to_be_focused()
        expect(p.locator('.graph-node[data-id]')).to_have_count(1)

    def test_game_worlds_library_and_textured_glb(self):
        p = self.page
        p.click('#quick-blank')
        p.click('#toggle-node-palette')
        category=p.locator('#hannes-library-category')
        level=p.locator('#hannes-library-level')
        entries=p.locator('#hannes-library-results .library-entry')
        expect(category).to_have_value('Game Worlds')
        expect(entries).to_have_count(6)
        for label in ('Beginner','Intermediate','Advanced'):
            level.select_option(label)
            expect(entries).to_have_count(2)
        level.select_option('')
        category.select_option('')
        expect(entries).to_have_count(93)
        category.select_option('Game Worlds')
        expect(entries.first).to_contain_text('Green Highlands')
        entries.first.get_by_role('button',name='Insert nodes',exact=True).click()
        expect(p.locator('#nodes-layer > .graph-node')).to_have_count(5)
        expect(p.locator('#preview-guidance')).to_be_hidden(timeout=60000)
        shader_errors=[]
        p.on('console', lambda msg: shader_errors.append(msg.text) if msg.type=='error' and ('WebGLProgram' in msg.text or 'shader error' in msg.text.lower()) else None)
        p.wait_for_function("""async()=>{
          const {view,materialImageCache}=await import('/src/viewer/state.js');
          return !!view.heightmap?.metadata?.materialLayers?.every(l=>!l.texture||materialImageCache.get(l.texture)?.pixels);
        }""",timeout=60000)
        self.assertTrue(p.evaluate("""async()=>{
          const {view}=await import('/src/viewer/state.js');
          const {applyTerrainMaterial}=await import('/src/viewer/materials/terrain-material.js');
          const canvas=view.renderer.domElement, width=canvas.width,height=canvas.height;
          // Software WebGL in CI does not need a full-size image to verify shader compilation.
          view.renderer.setSize(128,128,false);
          let ok=true;
          for(const mode of ['splat-planar','splat']){
            document.querySelector('#terrain-material').value=mode;
            applyTerrainMaterial(view.heightmap);view.renderer.render(view.scene,view.camera);
            if(!view.material.customProgramCacheKey().startsWith('hannes-splat-')||view.renderer.getContext().getError()!==0)ok=false;
          }
          document.querySelector('#terrain-material').value='terrain';
          applyTerrainMaterial(view.heightmap);view.renderer.setSize(width,height,false);
          return ok;
        }"""))
        self.assertEqual(shader_errors,[])
        results=p.evaluate("""async()=>{
          const {starterTemplates,materializeTemplateResolution}=await import('/src/editor/library/starter-templates.js');
          const {templateTerminal}=await import('/src/editor/library/template-terminal.js');
          const {evaluateGraph}=await import('/src/engine/core/graph.js');
          const {godotImages}=await import('/src/editor/export/godot/export.js');
          const {terrainGlb}=await import('/src/editor/export/godot/glb.js');
          const checks=[];
          for(const e of starterTemplates.filter(t=>t.category==='Game Worlds')){
            const t=materializeTemplateResolution(e,256),root=t.groups.find(g=>g.id===t.rootGroupId);
            const out=templateTerminal(t,root,'out',b=>b.from);
            const {result}=evaluateGraph({nodes:[...root.nodes,out.node],connections:[...root.connections,...out.connections]},{outputNodeId:'out'});
            const images=await godotImages(result);
            const data=terrainGlb(result,{size:500,chunkGrid:4,images});
            const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
            const gltf=JSON.parse(new TextDecoder().decode(data.subarray(20,20+view.getUint32(12,true))));
            checks.push({meshes:gltf.meshes.length,images:gltf.images.length,normal:!!gltf.materials[0].normalTexture,albedo:!!gltf.materials[0].pbrMetallicRoughness.baseColorTexture,roughness:!!gltf.materials[0].pbrMetallicRoughness.metallicRoughnessTexture});
          }
          return checks;
        }""")
        self.assertEqual(len(results),6)
        self.assertTrue(all(r=={'meshes':16,'images':3,'normal':True,'albedo':True,'roughness':True} for r in results))
 
    def test_studio_layer_actions_stay_visible(self):
        p = self.page
        p.set_viewport_size({'width':1280,'height':600})
        p.click('#quick-blank')
        for node_type, launcher, title, item, count in [
            ('height-material-layers','Open Material Studio','Material Studio','layer',20),
            ('biome-designer','Open Biome Studio','Biome Studio','biome',8),
        ]:
            p.evaluate("""async type=>{
              const {createNode}=await import('/src/editor/graph/model.js');
              const {select}=await import('/src/editor/graph/selection.js');
              select(createNode(type,300,60));
            }""",node_type)
            p.get_by_role('button',name=launcher).click()
            dialog=p.get_by_role('dialog',name=title)
            listing=dialog.locator('.biome-choice-list')
            add=dialog.get_by_role('button',name='Add '+item,exact=True)
            remove=dialog.get_by_role('button',name='Remove '+item,exact=True)
            def layout():
                return dialog.evaluate("""d=>{
                  const list=d.querySelector('.biome-choice-list'), actions=d.querySelector('.biome-list-actions'),
                    sidebar=actions.parentElement, a=actions.getBoundingClientRect(), l=list.getBoundingClientRect(),
                    s=sidebar.getBoundingClientRect(), workspace=d.querySelector('.material-studio-layout').getBoundingClientRect();
                  return {y:a.y,bottom:a.bottom,valid:l.bottom<=a.top+1 && a.bottom<=s.bottom+1 &&
                    a.bottom<=workspace.bottom+1 && a.bottom<=innerHeight+1 && l.height>0,
                    overflow:list.scrollHeight>list.clientHeight+1, scroll:list.scrollTop};
                }""")
            initial=layout()
            self.assertTrue(initial['valid'],(title,initial))
            for n in range(4,count):
                add.click()
                expect(listing.locator('button')).to_have_count(n+1)
                state=layout()
                self.assertTrue(state['valid'],(title,n+1,state))
                self.assertAlmostEqual(state['y'],initial['y'],delta=1)
            final=layout()
            self.assertTrue(final['overflow'],(title,final))
            self.assertGreater(final['scroll'],0,(title,final))
            expect(add).to_be_in_viewport()
            expect(remove).to_be_in_viewport()
            expect(listing.locator('button[aria-pressed=true]')).to_be_in_viewport()
            listing.evaluate('el=>el.scrollTop=0')
            self.assertAlmostEqual(layout()['y'],initial['y'],delta=1)
            listing.locator('button').first.click()
            remove.click()
            expect(listing.locator('button')).to_have_count(count-1)
            self.assertTrue(layout()['valid'])
            # At narrower widths the studios stack; the list remains bounded.
            p.set_viewport_size({'width':800,'height':600})
            self.assertTrue(listing.evaluate("""list=>list.scrollHeight>list.clientHeight &&
                list.getBoundingClientRect().bottom<=list.parentElement.querySelector('.biome-list-actions').getBoundingClientRect().top+1"""))
            add.click()
            expect(listing.locator('button')).to_have_count(count)
            dialog.get_by_role('button',name='Cancel',exact=True).click()
            p.get_by_role('dialog',name='Discard changes?').get_by_role('button',name='Discard',exact=True).click()
            expect(dialog).to_be_hidden()
            p.set_viewport_size({'width':1280,'height':600})

    def test_material_studio_layer_workflow(self):
        p = self.page
        p.set_viewport_size({'width':1280,'height':720})
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode}=await import('/src/editor/graph/model.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {openAssetStore,prepareTexture}=await import('/src/editor/assets/asset-store.js');
          const {makeThumbnail}=await import('/src/editor/assets/asset-visual.js');
          const id=createNode('height-material-layers',300,60);
          select(id); window.materialTarget=()=>s.graph.nodes.find(n=>n.id===id);
          const db=await openAssetStore();
          try{
            const assets=[],channels={};
            for(const [key,color] of [['albedo','#ac8d65'],['normal','#8080ff'],['roughness','#888888']]){
              const c=document.createElement('canvas');c.width=c.height=64;
              const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,64,64);
              const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));
              const a=await prepareTexture(new File([blob],key+'.png',{type:'image/png'}));
              a.thumbnail=await makeThumbnail(a.blob);assets.push(a);channels[key]=a.id;
            }
            const result=await db.savePbrBundle({name:'Test Sand',channels,normalConvention:'opengl'},assets);
            if(result.error)throw Error(result.error);
            window.materialPbrId=result.asset.id;
            for (let i=0;i<12;i++){
              const c=document.createElement('canvas');c.width=c.height=8;
              const ctx=c.getContext('2d');ctx.fillStyle=`rgb(${i*16},90,120)`;ctx.fillRect(0,0,8,8);
              const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));
              const asset=await prepareTexture(new File([blob],`Scroll Test ${i}.png`,{type:'image/png'}));
              asset.thumbnail=await makeThumbnail(asset.blob);await db.add(asset);
            }
            await db.saveCollection({id:"collection:sand",name:"Desert",assetIds:[result.asset.id,channels.albedo]});
          }finally{db.close();}
        }""")
        launch=p.get_by_role('button',name='Open Material Studio')
        launch.click()
        d=p.get_by_role('dialog',name='Material Studio')
        setup_name=d.get_by_label('Material setup name')
        expect(setup_name).to_be_visible()
        expect(d.get_by_role('button',name='Save',exact=True)).to_be_enabled()
        self.assertTrue(d.evaluate("""el=>{
          const [load,save]=el.querySelectorAll('.named-save-actions button');
          const a=load.getBoundingClientRect(),b=save.getBoundingClientRect();
          return Math.abs(a.top-b.top)<1 && Math.abs(a.width-b.width)<1 &&
            parseFloat(getComputedStyle(el.querySelector('.biome-list-actions')).borderTopWidth)>0;
        }"""))
        expect(d.locator('.biome-choice-list strong')).to_have_text(['Sand','Grass','Rock','Snow'])
        setup_name.fill('Sand and Stone')
        for _ in range(3):
            d.locator('.biome-choice-list button').last.click()
            d.get_by_role('button',name='Remove layer',exact=True).click()
        expect(setup_name).to_have_value('Sand and Stone')
        setup_y=d.locator('.layer-setup-actions').evaluate('el=>el.getBoundingClientRect().y')
        self.assertTrue(d.evaluate("d=>d.querySelector('.layer-setup-actions').getBoundingClientRect().bottom<=d.querySelector('.biome-choice-list').getBoundingClientRect().top+1"))
        expect(d.get_by_role('button',name='Surface',exact=True)).to_have_attribute('aria-pressed','true')
        d.get_by_label('Name',exact=True).fill('Sand')
        d.get_by_label('Name',exact=True).press('Tab')
        expect(d.locator('.biome-choice-list')).to_contain_text('Sand')
        value=d.get_by_label('Texture scale value',exact=True)
        value.fill('12.5')
        value.press('Tab')
        expect(value).to_have_value('12.5')
        expect(d.get_by_label('Texture scale',exact=True)).to_have_value('12.5')
        d.get_by_label('Variation (%) value',exact=True).fill('60')
        d.get_by_label('Variation (%) value',exact=True).press('Tab')
        d.get_by_label('Macro variation (%) value',exact=True).fill('50')
        d.get_by_label('Macro variation (%) value',exact=True).press('Tab')
        d.get_by_role('button',name='Texture',exact=True).click()
        expect(d.get_by_label('Live material texture preview')).to_be_visible()
        expect(d.get_by_label('Interactive illuminated material sphere')).to_be_hidden()
        d.get_by_role('button',name='Sphere',exact=True).click()
        if os.environ.get('HANNES_MATERIAL_SCREENSHOT'):
            p.screenshot(path=os.environ['HANNES_MATERIAL_SCREENSHOT'])
        self.assertTrue(d.evaluate("""el=>{
          const rect=q=>el.querySelector(q).getBoundingClientRect();
          const a=rect('.layer-studio-layers'),b=rect('.layer-studio-preview'),c=rect('.layer-studio-inspector');
          return a.right<=b.left+1&&b.right<=c.left+1&&
            rect('footer').bottom<=el.getBoundingClientRect().bottom+1;
        }"""))
        d.get_by_role('button',name='Assets',exact=True).click()
        library=d.locator('.studio-asset-browser')
        library.get_by_role('button',name='Collections',exact=True).click()
        library.get_by_role('button',name='Open collection Desert').click()
        expect(library.locator('.asset-card')).to_have_count(2)
        library.get_by_label('Assign Test Sand').click()
        library.get_by_role('button',name='All assets',exact=True).click()
        expect(d.locator('.layer-material-sample')).to_contain_text('PBR Set · Test Sand')
        expect(library.get_by_label('Texture set',exact=True)).to_have_count(0)
        expect(d.locator('header').get_by_role('button',name='Save')).to_have_count(0)
        expect(d.locator('.layer-studio-layers').get_by_role('button',name='Save')).to_be_visible()
        expect(d.get_by_role('button',name='Choose PBR Set',exact=True)).to_have_count(0)
        expect(library.locator('.asset-card.assigned')).to_have_count(1)
        self.assertTrue(library.locator('.asset-grid').evaluate("""el=>{
          const overflow=el.scrollHeight>el.clientHeight;
          el.scrollTop=el.scrollHeight;
          const scrollable=el.scrollTop>0 && getComputedStyle(el).overflowY==='auto';
          el.scrollTop=0;return overflow&&scrollable;
        }"""))
        # The list follows the editor's height even when the browser viewport remains fixed.
        p.set_viewport_size({'width':1600,'height':1000})
        grid=library.locator('.asset-grid')
        initial_height=grid.evaluate('el=>el.clientHeight')
        grip=d.locator('.hannes-window-resize-s').bounding_box()
        self.assertIsNotNone(grip)
        p.mouse.move(grip['x']+grip['width']/2,grip['y']+grip['height']/2)
        p.mouse.down()
        p.mouse.move(grip['x']+grip['width']/2,grip['y']+grip['height']/2+75,steps=6)
        p.mouse.up()
        expect(grid).to_be_visible()
        p.wait_for_function("""height=>document.querySelector('.layer-studio-dialog .asset-grid').clientHeight>height+30""",arg=initial_height)
        grown_height=grid.evaluate('el=>el.clientHeight')
        grip=d.locator('.hannes-window-resize-s').bounding_box()
        p.mouse.move(grip['x']+grip['width']/2,grip['y']+grip['height']/2)
        p.mouse.down()
        p.mouse.move(grip['x']+grip['width']/2,grip['y']+grip['height']/2-75,steps=6)
        p.mouse.up()
        p.wait_for_function("""height=>document.querySelector('.layer-studio-dialog .asset-grid').clientHeight<height-30""",arg=grown_height)
        p.set_viewport_size({'width':1280,'height':720})
        if os.environ.get('HANNES_MATERIAL_ASSETS_SCREENSHOT'):
            p.screenshot(path=os.environ['HANNES_MATERIAL_ASSETS_SCREENSHOT'])
        d.get_by_role('button',name='Remove PBR Set',exact=True).click()
        expect(d.locator('.layer-material-sample')).to_contain_text('Not assigned')
        library.get_by_label('Assign Test Sand').click()
        expect(d.locator('.layer-material-sample')).to_contain_text('PBR Set · Test Sand')
        library.get_by_label('Assign albedo.png').click()
        expect(d.locator('.layer-material-sample')).to_contain_text('Texture · albedo.png')
        library.get_by_label('Assign Test Sand').click()
        expect(d.locator('.layer-material-sample')).to_contain_text('PBR Set · Test Sand')
        d.get_by_label('Assign to').select_option('normalMap')
        expect(library.get_by_label('Assign Test Sand')).to_have_count(0)
        expect(library.get_by_label('Assign normal.png')).to_be_visible()
        library.get_by_label('Assign normal.png').click()
        expect(d.locator('.layer-material-sample')).to_contain_text('normal.png')
        d.get_by_role('button',name='Add layer',exact=True).click()
        expect(d.locator('.biome-choice-list button')).to_have_count(2)
        self.assertAlmostEqual(d.locator('.layer-setup-actions').evaluate('el=>el.getBoundingClientRect().y'),setup_y,delta=1)
        d.get_by_role('button',name='Surface',exact=True).click()
        d.get_by_label('Name',exact=True).fill('Stone')
        d.get_by_label('Name',exact=True).press('Tab')
        d.locator('.biome-choice-list button').first.click()
        expect(value).to_have_value('12.5')
        d.get_by_role('button',name='Apply',exact=True).click()
        expect(d).to_be_hidden()
        actual=p.evaluate("""()=>{const l=materialTarget().parameters.layers;
          return {names:l.map(x=>x.name),scale:l[0].textureScale,variation:l[0].textureVariation,macro:l[0].macroVariation,
            set:l[0].pbrSetId===materialPbrId,normal:!!l[0].normalMapAssetId,rough:!!l[0].roughnessMap};}""")
        self.assertEqual(actual,{'names':['Sand','Stone'],'scale':12.5,'variation':60,'macro':50,'set':True,'normal':True,'rough':True})
        launch.click()
        expect(setup_name).to_be_visible()
        setup_name.fill('Sand and Stone')
        d.get_by_role('button',name='Save',exact=True).click()
        expect(d.locator('.named-save-status')).to_contain_text('Saved')
        expect(p.locator('dialog[open]')).to_have_count(0)
        expect(setup_name).to_have_value('Sand and Stone')
        d.get_by_role('button',name='Remove layer',exact=True).click()
        setup_name.fill('SAND AND STONE')
        d.get_by_role('button',name='Save',exact=True).click()
        confirmation=p.get_by_role('dialog',name='Overwrite asset')
        expect(confirmation).to_be_visible()
        confirmation.get_by_role('button',name='Cancel',exact=True).click()
        expect(d.locator('.named-save-status')).to_contain_text('Overwrite cancelled')
        setup_name.fill('Temporary draft')
        d.get_by_role('button',name='Load',exact=True).click()
        full_library=p.locator('#hannes-library-modal')
        preset=full_library.locator('.asset-card-selectable').filter(has_text='Sand and Stone')
        expect(preset).to_have_count(1)
        preset.click()
        expect(full_library).to_be_hidden()
        expect(setup_name).to_have_value('Sand and Stone')
        expect(d.locator('.biome-choice-list button')).to_have_count(2)
        expect(d.locator('.biome-choice-list')).to_contain_text('Sand')
        # A confirmed overwrite updates a single Library entry, without applying the draft.
        before=p.evaluate("""async()=>{const {openAssetStore}=await import('/src/editor/assets/asset-store.js');const db=await openAssetStore();try{return (await db.list()).find(a=>a.kind==='preset')}finally{db.close()}}""")
        d.get_by_label('Name',exact=True).fill('Updated Sand')
        d.get_by_label('Name',exact=True).press('Tab')
        d.get_by_role('button',name='Save',exact=True).click()
        confirmation=p.get_by_role('dialog',name='Overwrite asset')
        confirmation.get_by_role('button',name='Overwrite',exact=True).click()
        expect(d.locator('.named-save-status')).to_contain_text('Overwritten')
        after=p.evaluate("""async()=>{const {openAssetStore}=await import('/src/editor/assets/asset-store.js');const db=await openAssetStore();try{return (await db.list()).filter(a=>a.kind==='preset')}finally{db.close()}}""")
        self.assertEqual(len(after),1)
        self.assertEqual(after[0]['id'],before['id'])
        self.assertEqual(after[0]['layers'][0]['name'],'Updated Sand')
        d.get_by_label('Name',exact=True).fill('Uncommitted')
        d.get_by_role('button',name='Cancel',exact=True).click()
        warning=p.get_by_role('dialog',name='Discard changes?')
        warning.get_by_role('button',name='Cancel',exact=True).click()
        expect(d.get_by_label('Name',exact=True)).to_have_value('Uncommitted')
        d.get_by_role('button',name='Cancel',exact=True).click()
        warning.get_by_role('button',name='Discard',exact=True).click()
        self.assertEqual(p.evaluate("()=>materialTarget().parameters.layers[0].name"),'Sand')
        launch.click()
        # At a narrow viewport the workspace stacks without horizontal overflow
        # and preserves an accessible footer.
        p.set_viewport_size({'width':480,'height':720})
        self.assertTrue(d.evaluate("""el=>{
          const b=el.getBoundingClientRect(),l=el.querySelector('.material-studio-layout');
          return b.left>=-1&&b.right<=innerWidth+1&&l.scrollWidth<=l.clientWidth+2&&el.querySelector('footer').getBoundingClientRect().bottom<=b.bottom+1;
        }"""))
        d.get_by_role('button',name='Cancel',exact=True).click()

    def test_library_direct_asset_actions(self):
        p = self.page
        p.set_viewport_size({'width':1280,'height':720})
        p.click('#toggle-node-palette')
        p.click('#hannes-library-assets')
        library = p.locator('#hannes-library-modal')
        actions = p.locator('#assets-library-actions')
        for label in ('Import Textures','Assemble PBR Set','Generate Texture'):
            expect(actions.get_by_role('button',name=label,exact=True)).to_be_visible()
        expect(p.locator('dialog[open]')).to_have_count(0)
        expect(p.locator('#assets-add-open')).to_have_count(0)
        with p.expect_file_chooser() as picker:
            actions.get_by_role('button',name='Import Textures').press('Enter')
        picker.value.set_files(ROOT / 'assets/template-thumbnails/hannes-starter-abyss.png')
        expect(p.locator('#assets-add-status')).to_contain_text('1 textures added')
        expect(p.locator('.asset-library-row').filter(has_text='hannes-starter-abyss.png')).to_have_count(1)
        actions.get_by_role('button',name='Assemble PBR Set').click()
        editor=p.get_by_role('dialog',name='PBR Asset Editor')
        expect(editor).to_be_visible()
        expect(p.locator('dialog[open]')).to_have_count(1)
        self.assertTrue(editor.evaluate("""d=>Math.abs(d.querySelector('.pbr-layout label input').getBoundingClientRect().bottom-
          d.querySelector('input[type=search]').getBoundingClientRect().bottom)<=2"""))
        save=editor.get_by_role('button',name='Save PBR Set',exact=True)
        expect(save).to_be_disabled()
        expect(editor.locator('.pbr-channel > button:first-child')).to_have_text([
          'Albedo — Not assigned','Normal — Not assigned','Height — Not assigned',
          'Roughness — Not assigned','Metallic — Not assigned','Ambient occlusion — Not assigned'])
        self.assertTrue(editor.locator('.pbr-channel > button:last-child').evaluate_all('xs=>xs.every(x=>x.disabled)'))
        editor.get_by_label('Material name').fill('Test material')
        expect(save).to_be_disabled()
        editor.get_by_label('Assign hannes-starter-abyss.png').click()
        expect(save).to_be_enabled()
        editor.locator('.pbr-channel > button:last-child').first.click()
        expect(save).to_be_disabled()
        editor.get_by_label('Assign hannes-starter-abyss.png').click()
        expect(save).to_be_enabled()
        editor.get_by_role('button',name='Save PBR Set').click()
        expect(editor).to_be_hidden()
        row=library.locator('.asset-library-row').filter(has_text='Test material')
        expect(row).to_have_count(1)
        row.get_by_role('button',name='Edit',exact=True).click()
        editor.get_by_label('Material name').fill('Edited material')
        editor.get_by_role('button',name='Save PBR Set').click()
        row=library.locator('.asset-library-row').filter(has_text='Edited material')
        expect(row).to_have_count(1)
        expect(row.get_by_role('button',name='Delete',exact=True)).to_have_count(1)
        row.get_by_role('button',name='Delete',exact=True).click()
        p.get_by_role('dialog',name='Delete asset').get_by_role('button',name='Delete',exact=True).click()
        expect(row).to_have_count(0)
        expect(editor).to_be_hidden()
        expect(library).to_be_visible()
        p.get_by_label('Asset type').select_option('')
        texture=library.locator('.asset-library-row').filter(has_text='hannes-starter-abyss.png')
        expect(texture).to_have_count(1)
        texture.get_by_role('button',name='Delete',exact=True).click()
        p.get_by_role('dialog',name='Delete asset').get_by_role('button',name='Delete',exact=True).click()
        expect(texture).to_have_count(0)
        p.click('#hannes-library-templates')
        expect(actions).to_be_hidden()
        p.click('#hannes-library-assets')
        expect(actions).to_be_visible()
        self.assertTrue(actions.evaluate("""el=>{
          const rects=[...el.querySelectorAll('button')].map(b=>b.getBoundingClientRect());
          return rects.every(r=>Math.abs(r.top-rects[0].top)<=2);
        }"""))
        p.set_viewport_size({'width':480,'height':720})
        self.assertTrue(actions.evaluate("""el=>{
          const b=el.closest('.hannes-library-dialog').getBoundingClientRect();
          return [...el.querySelectorAll('button')].every(x=>{const r=x.getBoundingClientRect();return r.left>=b.left-1&&r.right<=b.right+1;});
        }"""))
        actions.get_by_role('button',name='Generate Texture').click()
        generator=p.get_by_role('dialog',name='Texture Generator')
        expect(generator).to_be_visible()
        generator.press('Escape')
        expect(generator).to_be_hidden()
        expect(library).to_be_visible()

    def test_texture_generator_library(self):
        p = self.page
        p.set_viewport_size({'width':1280,'height':720})
        p.click('#toggle-node-palette')
        p.click('#hannes-library-assets')
        def launch():
            p.get_by_role('button',name='Generate Texture',exact=True).click()
            dialog=p.get_by_role('dialog',name='Texture Generator',exact=True)
            expect(dialog.locator('.texture-generator-status')).to_contain_text('Ready',timeout=20000)
            return dialog
        dialog=launch()
        dialog.get_by_label('Material',exact=True).select_option('rock')
        expect(dialog.locator('.texture-generator-status')).to_contain_text('Ready',timeout=20000)
        dialog.get_by_label('Preview channel').select_option('normal')
        dialog.get_by_label('Preview tiling').select_option('1')
        self.assertEqual(dialog.locator('canvas').evaluate('c=>c.width'),256)
        dialog.get_by_label('Preview tiling').select_option('3')
        self.assertEqual(dialog.locator('canvas').evaluate('c=>c.width'),768)
        dialog.get_by_label('Preview channel').select_option('albedo')
        dialog.get_by_label('Resolution',exact=True).select_option('512')
        scale=dialog.get_by_label('Detail scale value',exact=True)
        scale.fill('1.5')
        scale.press('Tab')
        expect(scale).to_have_value('1.5')
        dialog.get_by_role('button',name='Reset Detail scale',exact=True).click()
        expect(scale).to_have_value('1')
        dialog.get_by_role('button',name='Undo',exact=True).click()
        expect(scale).to_have_value('1.5')
        dialog.get_by_role('button',name='Reset Detail scale',exact=True).click()
        expect(scale).to_have_value('1')
        dialog.get_by_label('Seed',exact=True).fill('77')
        dialog.get_by_label('Seed',exact=True).press('Tab')
        expect(dialog.get_by_label('Name',exact=True)).to_have_value('Rock 77')
        dialog.get_by_role('button',name='Undo',exact=True).click()
        expect(dialog.get_by_label('Seed',exact=True)).to_have_value('42')
        expect(dialog.get_by_label('Name',exact=True)).to_have_value('Rock 42')
        expect(dialog.locator('.texture-generator-status')).to_contain_text('Ready',timeout=20000)
        self.assertTrue(dialog.evaluate("""d=>{
          const b=d.getBoundingClientRect();
          return d.querySelector("footer").getBoundingClientRect().bottom<=b.bottom+1 &&
            d.querySelector("h2").getBoundingClientRect().top>=b.top-1 &&
            [...d.querySelectorAll(".texture-generator-field")].every(row=>{
              const [label,control,reset]=[...row.children].map(c=>c.getBoundingClientRect());
              return label.right<=control.left+1&&control.right<=reset.left+1&&
                Math.abs((control.top+control.bottom-reset.top-reset.bottom)/2)<=2;
            });
        }"""))
        if os.environ.get('HANNES_TEXTURE_SCREENSHOT'):
            p.screenshot(path=os.environ['HANNES_TEXTURE_SCREENSHOT'])
        dialog.get_by_role('button',name='Save PBR Set',exact=True).click()
        expect(dialog.locator('.texture-generator-status')).to_contain_text('Saved “Rock 42”',timeout=30000)
        expect(dialog).to_be_visible()
        expect(dialog.get_by_role('button',name='Save PBR Set',exact=True)).to_be_disabled()
        result=p.evaluate("""async()=>{
          const {openAssetStore}=await import('/src/editor/assets/asset-store.js');
          const db=await openAssetStore();
          try {
            const records=await db.list(), set=records.find(r=>r.kind==='pbr');
            if(!set) throw Error('Generated PBR set missing');
            const images=await Promise.all(Object.values(set.channels).map(id=>db.get(id)));
            return {name:set.name,convention:set.normalConvention,channels:Object.keys(set.channels).sort(),
              images:images.every(a=>a.width===512&&a.height===512&&a.mime==='image/png'&&a.blob.size>0)};
          } finally {db.close();}
        }""")
        self.assertEqual(result,{'name':'Rock 42','convention':'opengl','channels':['albedo','ao','height','metallic','normal','roughness'],'images':True})
        previous=p.evaluate("""async()=>{const {openAssetStore}=await import('/src/editor/assets/asset-store.js');const db=await openAssetStore();try{return (await db.list()).find(r=>r.kind==='pbr')}finally{db.close()}}""")
        dialog.get_by_label('Resolution',exact=True).select_option('256')
        dialog.get_by_role('button',name='Save PBR Set',exact=True).click()
        confirmation=p.get_by_role('dialog',name='Overwrite asset')
        expect(confirmation).to_be_visible()
        confirmation.get_by_role('button',name='Overwrite',exact=True).click()
        expect(dialog.locator('.texture-generator-status')).to_contain_text('Overwritten “Rock 42”',timeout=30000)
        actual=p.evaluate("""async()=>{const {openAssetStore}=await import('/src/editor/assets/asset-store.js');const db=await openAssetStore();try{const records=await db.list(),sets=records.filter(r=>r.kind==='pbr');return {id:sets[0].id,count:sets.length,channels:sets[0].channels}}finally{db.close()}}""")
        self.assertEqual(actual['id'],previous['id'])
        self.assertEqual(actual['count'],1)
        self.assertNotEqual(actual['channels'],previous['channels'])
        # Generate two additional assets without reopening the editor.
        dialog.get_by_label('Material',exact=True).select_option('sand')
        dialog.get_by_label('Resolution',exact=True).select_option('256')
        expect(dialog.locator('.texture-generator-status')).to_contain_text('Ready',timeout=20000)
        dialog.get_by_role('button',name='Save PBR Set',exact=True).click()
        expect(dialog.locator('.texture-generator-status')).to_contain_text('Saved “Sand 42”',timeout=30000)
        expect(dialog).to_be_visible()
        dialog.get_by_label('Material',exact=True).select_option('grass')
        expect(dialog.locator('.texture-generator-status')).to_contain_text('Ready',timeout=20000)
        dialog.get_by_role('button',name='Save Texture',exact=True).click()
        expect(dialog.locator('.texture-generator-status')).to_contain_text('Saved “Grass 42”',timeout=30000)
        expect(dialog).to_be_visible()
        dialog.get_by_role('button',name='Undo',exact=True).click()
        expect(dialog.get_by_label('Material',exact=True)).to_have_value('sand')
        dialog.get_by_role('button',name='Close',exact=True).click()
        expect(dialog).to_be_hidden()
        expect(p.locator('.asset-library-row').filter(has_text='Grass 42')).to_have_count(1)
        p.select_option('#assets-filter-host select[aria-label="Asset type"]','pbr')
        expect(p.locator('.asset-library-row').filter(has_text='Sand 42')).to_have_count(1)
        expect(p.locator('.asset-library-row').filter(has_text='Rock 42')).to_have_count(1)
        with p.expect_download(timeout=20000) as downloaded:
            p.locator('.asset-library-row').filter(has_text='Rock 42').get_by_role('button',name='Export ZIP').click()
        with ZipFile(downloaded.value.path()) as archive:
            self.assertIsNone(archive.testzip())
            self.assertTrue({'textures/albedo.png','textures/normal.png','textures/height.png','textures/roughness.png','textures/ao.png','textures/metallic.png'}.issubset(archive.namelist()))

        # Create a collection in the main Library with both an individual texture and a PBR Set.
        p.get_by_role('button',name='Collections',exact=True).click()
        p.get_by_role('button',name='New Collection',exact=True).click()
        collection=p.get_by_role('dialog',name='New Collection')
        collection.get_by_label('Collection name',exact=True).fill('Landscape')
        collection.get_by_label('Search collection assets').fill('Rock 42')
        collection.locator('label.asset-collection-option').filter(has_text='Rock 42').filter(has_text='PBR Set').get_by_role('checkbox').check()
        collection.get_by_label('Search collection assets').fill('Grass 42')
        collection.locator('label.asset-collection-option').filter(has_text='Grass 42').get_by_role('checkbox').check()
        collection.get_by_role('button',name='Save Collection').click()
        p.locator('#hannes-library-search').fill('Land')
        p.get_by_role('button',name='Open collection Landscape').click()
        expect(p.locator('.asset-library-row')).to_have_count(2)
        p.get_by_role('button',name='Collections',exact=True).click()
        p.locator('.asset-collection-card').filter(has_text='Landscape').get_by_role('button',name='Delete').click()
        p.get_by_role('dialog',name='Delete collection').get_by_role('button',name='Delete',exact=True).click()
        expect(p.locator('.asset-collection-card')).to_have_count(0)
        p.get_by_role('button',name='All assets',exact=True).click()
        expect(p.locator('.asset-library-row').filter(has_text='Grass 42')).to_have_count(1)
        # Deleting the container must not delete its assets.
        expect(p.locator('.asset-library-row').filter(has_text='Rock 42').filter(has_text='PBR Set')).to_have_count(1)
        dialog=launch()
        dialog.press('Escape')
        expect(dialog).to_be_hidden()

    def test_settlement_layout_templates(self):
        for template,name,count in [
            ('village-layout-basics','Village Layout Basics',7),
            ('coastal-village-layout','Coastal Village Layout',10),
            ('protected-village-layout','Village with Protected Grove',10),
        ]:
            with self.subTest(template=template):
                context=self.browser.new_context(viewport={'width':1600,'height':1000})
                self.addCleanup(context.close)
                p=context.new_page()
                p.on('pageerror',lambda error:self.errors.append(str(error)))
                context.route('**/*',lambda route:route.continue_() if route.request.url.startswith(self.url) else route.abort())
                p.goto(self.url)
                p.locator('#hannes-startup-enter').click(timeout=30000)
                p.click('#quick-blank')
                p.evaluate("""id=>document.dispatchEvent(new CustomEvent('hannes:browse-academy-template',
                  {detail:{id:'hannes-starter-'+id}}))""",template)
                entry=p.locator('#hannes-library-modal .library-entry').filter(has_text=name)
                expect(entry).to_have_count(1)
                entry.locator('img').evaluate('(img)=>img.decode()')
                entry.get_by_role('button',name='Insert nodes',exact=True).click()
                expect(p.locator('#graph-status')).to_contain_text('Ready',timeout=30000)
                result=p.evaluate("""async()=>{
                  const {editorState:s}=await import('/src/editor/app/state.js');
                  const {view}=await import('/src/viewer/state.js');
                  return {count:s.graph.nodes.length,
                    layouts:s.graph.nodes.filter(n=>n.type==='settlement-layout').length,
                    noGroups:s.graph.nodes.every(n=>n.type!=='group'),
                    colors:view.heightmap.metadata.materialLayers.map(l=>l.name),
                    maps:view.heightmap.metadata.materialWeightMaps.length,
                    id:s.graph.nodes.find(n=>n.type==='settlement-layout').id};
                }""")
                self.assertEqual(result['count'],count)
                self.assertEqual(result['layouts'],1)
                self.assertTrue(result['noGroups'])
                self.assertIn('Building Footprints',result['colors'])
                self.assertEqual(result['maps'],len(result['colors']))
                if template=='coastal-village-layout': self.assertIn('Water',result['colors'])
                if template=='protected-village-layout': self.assertIn('Protected Grove',result['colors'])
                expect(p.get_by_label('Layout',exact=True)).to_be_visible()
                zoom=int(p.locator('#zoom-level').inner_text().strip('%'))
                self.assertGreaterEqual(zoom,55)
                expect(p.locator('#hannes-library-modal')).to_be_hidden()
                p.wait_for_function("""()=>{
                  const stage=document.querySelector('#graph-stage').getBoundingClientRect();
                  const nodes=[...document.querySelectorAll('#nodes-layer > .graph-node')];
                  return nodes.length>0&&nodes.every(n=>{
                    const r=n.getBoundingClientRect();
                    return r.left>=stage.left&&r.right<=stage.right&&r.top>=stage.top&&r.bottom<=stage.bottom;
                  });
                }""",timeout=10000)
                p.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")

                if os.environ.get('HANNES_TEMPLATE_SCREENSHOT_DIR'):
                    p.screenshot(path=str(Path(os.environ['HANNES_TEMPLATE_SCREENSHOT_DIR'])/(template+'.png')))

    def test_settlement_layout_prototype(self):
        p = self.page
        source = ROOT / 'projects/prototypes/settlement-layout/HANNES-Settlement-Layout-Example.json'
        p.set_input_files('#project-file', str(source))
        layout = p.locator('.graph-node[data-id="layout"]')
        expect(layout).to_be_visible(timeout=20000)
        expect(p.locator('#nodes-layer > .graph-node')).to_have_count(5)
        for label in ['Building Mask', 'Road Mask', 'Plaza Mask', 'Settlement Mask']:
            expect(layout).to_contain_text(label)
        layout.locator('.node-head').click()
        expect(p.get_by_label('Layout', exact=True)).to_have_value('Organic')
        expect(p.get_by_label('Mask resolution', exact=True)).to_have_value('Input')
        def mask_size(port):
            return layout.locator(f'.port-resolution[data-resolution-side="output"][data-resolution-port="{port}"]')
        for port in ['buildings','roads','plaza','settlement']:
            expect(mask_size(port)).to_have_text('512 × 512',timeout=20000)
        p.get_by_label('Layout', exact=True).select_option('Regular')
        p.get_by_role('spinbutton', name="Building density (%)", exact=True).fill('0')
        p.get_by_role('spinbutton', name="Building density (%)", exact=True).press('Tab')
        p.get_by_label('Mask resolution', exact=True).select_option('128')
        for port in ['buildings','roads','plaza','settlement']:
            expect(mask_size(port)).to_have_text('128 × 128',timeout=20000)
        result = p.evaluate("""async()=>{
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {evaluateGraph}=await import('/src/engine/core/graph.js');
          const n=s.graph.nodes.find(n=>n.id==='layout');
          const r=evaluateGraph(s.graph,{outputNodeId:'layout',outputPort:'buildings'});
          const roads=evaluateGraph(s.graph,{outputNodeId:'layout',outputPort:'roads'});
          return {style:n.parameters.style, empty:r.result.data.every(v=>v===0),
            roads:roads.result.data.some(v=>v>0), w:roads.result.width};
        }""")
        self.assertEqual(result,{'style':'Regular','empty':True,'roads':True,'w':128})
        p.get_by_role('spinbutton', name="Building density (%)", exact=True).fill('85')
        p.get_by_role('spinbutton', name="Building density (%)", exact=True).press('Tab')
        p.get_by_label('Layout', exact=True).select_option('Organic')
        p.get_by_label('Mask resolution', exact=True).select_option('Input')
        expect(mask_size('buildings')).to_have_text('512 × 512',timeout=20000)
        if os.environ.get('HANNES_SETTLEMENT_SCREENSHOT'):
            p.screenshot(path=os.environ['HANNES_SETTLEMENT_SCREENSHOT'])

    def test_node_resolution_readouts(self):
        p = self.page
        p.click('#quick-blank')
        ids=p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {evaluate}=await import('/src/editor/evaluation/evaluate.js');
          const a=createNode('noise',20,80), b=createNode('noise',20,260), m=createNode('radial-mask',20,450), blend=createNode('masked-blend',315,155), o=createNode('output',610,155);
          const params=id=>s.graph.nodes.find(n=>n.id===id).parameters;
          params(a).resolution=128; params(b).resolution=256; params(m).resolution=64;
          params(o).outputResolution='512';
          for (const [from,port] of [[a,'a'],[b,'b'],[m,'mask']]) connect(from,'heightmap',blend,port);
          connect(blend,'heightmap',o,'heightmap');
          select(o); evaluate();
          window.readoutTest={params,select,evaluate,ids:{a,b,m,blend,o}};
          return {a,b,m,blend,o};
        }""")
        def readout(node,side,port):
            return p.locator(f'.graph-node[data-id="{ids[node]}"] .port-resolution[data-resolution-side="{side}"][data-resolution-port="{port}"]')
        expect(readout('a','output','heightmap')).to_have_text('128 × 128',timeout=20000)
        expect(readout('b','output','heightmap')).to_have_text('256 × 256')
        expect(readout('m','output','heightmap')).to_have_text('64 × 64')
        expect(readout('blend','input','a')).to_have_text('128 × 128')
        expect(readout('blend','input','b')).to_have_text('256 × 256')
        expect(readout('blend','input','mask')).to_have_text('64 × 64')
        expect(readout('blend','output','heightmap')).to_have_text('256 × 256')
        terminal=p.locator(f'.graph-node[data-id="{ids["o"]}"] .terminal-resolution')
        expect(terminal).to_have_text('512 × 512')
        p.evaluate("()=>{const {params,ids,evaluate}=window.readoutTest;params(ids.b).resolution=128;evaluate();}")
        expect(readout('blend','output','heightmap')).to_have_text('128 × 128',timeout=20000)
        expect(readout('a','output','heightmap')).to_have_text('128 × 128')
        expect(terminal).to_have_text('512 × 512')
        p.evaluate("""async()=>{
          const {render}=await import('/src/editor/graph/node-view.js');render();
        }""")
        expect(readout('blend','input','mask')).to_have_text('64 × 64')
        expect(terminal).to_have_text('512 × 512')
        # All labels stay in their fixed-width port stack.
        self.assertTrue(p.locator('.port-resolution:visible').evaluate_all("""els=>els.every(e=>e.scrollWidth<=e.parentElement.clientWidth+1)"""))

    def test_node_resolution_policy_controls(self):
        p = self.page
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const n=createNode('noise',10,40), f=createNode('field-painter',300,40), o=createNode('output',600,40);
          const params=id=>s.graph.nodes.find(n=>n.id===id).parameters;
          params(n).resolution=128;
          window.resolutionNodes={n,f,o,select,params,connect};
          select(f);
        }""")
        expect(p.get_by_role('spinbutton',name='Resolution',exact=True)).to_be_visible()
        expect(p.get_by_label('Resolution source',exact=True)).to_have_count(0)
        p.evaluate("()=>{const {n,f,o,select,connect}=window.resolutionNodes;connect(n,'heightmap',f,'heightmap');select(f);connect(f,'heightmap',o,'heightmap');select(f);}")
        expect(p.get_by_label('Resolution source',exact=True)).to_have_value('Input')
        expect(p.get_by_role('spinbutton',name='Resolution',exact=True)).to_have_count(0)
        p.get_by_label('Resolution source',exact=True).select_option('Custom')
        expect(p.get_by_role('spinbutton',name='Resolution',exact=True)).to_be_visible()
        p.get_by_role('spinbutton',name='Resolution',exact=True).fill('64')
        p.get_by_role('spinbutton',name='Resolution',exact=True).press('Tab')
        p.evaluate("()=>{const {o,select}=window.resolutionNodes;select(o);}")
        expect(p.get_by_label('Terrain resolution',exact=True)).to_have_value('Input')
        p.get_by_label('Terrain resolution',exact=True).select_option('128')
        p.wait_for_function("()=>window.resolutionNodes.params(window.resolutionNodes.o).outputResolution==='128'")
        dims = p.evaluate("""async()=>{
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {evaluateGraph}=await import('/src/engine/core/graph.js');
          const {f,o}=window.resolutionNodes;
          const field=evaluateGraph(s.graph,{outputNodeId:f,outputPort:'heightmap'}).result;
          const terrain=evaluateGraph(s.graph,{outputNodeId:o}).result;
          return [field.width,terrain.width];
        }""")
        self.assertEqual(dims,[64,128])

    def test_terrain_composer_compact_editor(self):
        p = self.page
        p.set_viewport_size({'width': 1920, 'height': 1080})
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {openTerrainLayoutStudio}=await import('/src/editor/properties/terrain/dialogs/terrain-layout-studio.js');
          const source=createNode('noise',10,60), other=createNode('noise',10,300), composer=createNode('terrain-composer',300,60);
          const target=()=>s.graph.nodes.find(n=>n.id===composer);
          for(const id of [source,other]) s.graph.nodes.find(n=>n.id===id).parameters.resolution=128;
          Object.assign(target().parameters,{gridSize:'2',tileResolution:128});
          for(const [id,port] of [[source,'r1c1'],[other,'r1c2'],[other,'r2c1'],[other,'r2c2']])
            if(!connect(id,'heightmap',composer,port)) throw Error('Could not connect composer');
          select(composer);
          window.composerTarget=target;
          window.composerConnection=()=>s.graph.connections.find(e=>e.to.node===composer&&e.from.node===source)?.to.input;
          window.openLegacyComposer=()=>{target().parameters.gridSize='8';openTerrainLayoutStudio(target());};
        }""")
        p.get_by_role('button', name='Open Terrain Layout Studio').click()
        dialog = p.get_by_role('dialog', name='Terrain Layout Studio')
        body = dialog.locator('.terrain-layout-body')
        tiles = dialog.locator('.terrain-layout-tile')
        expect(dialog).to_be_visible()
        expect(tiles).to_have_count(4)
        expect(dialog.locator('.hannes-window-scale')).to_be_visible()
        expect(dialog.locator('.terrain-layout-quick .hint')).to_contain_text('Composed heightmap', timeout=20000)

        def assert_fits():
            p.wait_for_function("""()=>{
              const el=document.querySelector('.terrain-layout-body');
              if(!el || el.clientHeight===0) return false;
              return el.scrollHeight<=el.clientHeight+1 && el.scrollWidth<=el.clientWidth+1;
            }""", timeout=10000)
            self.assertTrue(tiles.evaluate_all("""items=>items.every(el=>{
              const a=el.getBoundingClientRect();
              return a.width>0 && Math.abs(a.width-a.height)<=1;
            })"""))
            expect(dialog.get_by_role('button',name='Apply',exact=True)).to_be_in_viewport()
            expect(dialog.get_by_role('button',name='Assign Output')).to_be_in_viewport()
            expect(dialog.get_by_role('button',name='Disconnect Tile')).to_be_in_viewport()

        assert_fits()
        grid = dialog.get_by_label('Grid Size', exact=True)
        grid.select_option('4')
        expect(tiles).to_have_count(16)
        p.set_viewport_size({'width': 1280, 'height': 720})
        assert_fits()
        grid.select_option('2')
        expect(tiles).to_have_count(4)
        assert_fits()
        tiles.first.click()
        expect(dialog.get_by_label('Existing heightmap output')).to_be_enabled()
        expect(dialog.get_by_role('button',name='Disconnect Tile')).to_be_enabled()
        dialog.get_by_role('button',name='Disconnect Tile').click()
        expect(dialog.get_by_role('button',name='Apply',exact=True)).to_be_enabled()
        dialog.get_by_role('button',name='Reset Draft').click()
        expect(dialog.get_by_role('button',name='Apply',exact=True)).to_be_disabled()
        tiles.first.click()
        tiles.nth(1).click()
        dialog.get_by_role('button',name='Apply',exact=True).click()
        expect(dialog).to_be_hidden()
        self.assertEqual(p.evaluate('window.composerConnection()'),'r1c2')

        # Legacy 8×8 stays editable; shrinking the window keeps the tools
        # reachable through one thin body scrollbar rather than clipping.
        p.evaluate('window.openLegacyComposer()')
        expect(tiles).to_have_count(64)
        assert_fits()
        p.set_viewport_size({'width': 480, 'height': 480})
        p.wait_for_function("""()=>{
          const el=document.querySelector('.terrain-layout-body');
          return el && el.scrollHeight>el.clientHeight &&
            el.scrollWidth<=el.clientWidth+2 && getComputedStyle(el).scrollbarWidth==='thin';
        }""",timeout=10000)
        body.evaluate('el=>el.scrollTop=el.scrollHeight')
        self.assertGreater(body.evaluate('el=>el.scrollTop'),0)
        expect(dialog.get_by_role('button',name='Disconnect Tile')).to_be_in_viewport()
        dialog.get_by_role('button',name='Cancel').click()
        expect(dialog).to_be_hidden()

    def test_world_studio_compact_editor(self):
        p = self.page
        p.set_viewport_size({'width': 1920, 'height': 1080})
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const world=createNode('world',300,60);
          const target=()=>s.graph.nodes.find(n=>n.id===world);
          Object.assign(target().parameters,{worldResolution:'256',worldGrid:'4'});
          for(const y of [60,300]){
            const source=createNode('noise',10,y);
            s.graph.nodes.find(n=>n.id===source).parameters.resolution=128;
            if(!connect(source,'heightmap',world,'source-new')) throw Error('Could not connect world source');
          }
          select(world);
          window.worldTarget=target;
        }""")
        p.get_by_role('button',name='Open World Studio').click()
        dialog = p.get_by_role('dialog',name='World Studio')
        body = dialog.locator('.world-studio-body')
        layout = dialog.get_by_label('Paintable world grid')
        preview = dialog.get_by_label('World heightmap preview')
        undo = dialog.get_by_role('button',name='Undo',exact=True)
        apply = dialog.get_by_role('button',name='Apply',exact=True)
        sources = dialog.locator('.world-output-name')
        expect(sources).to_have_count(2)
        expect(dialog.locator('.world-studio-summary')).to_contain_text('4 × 4 tiles')

        def assert_fits():
            p.wait_for_function("""()=>{
              const el=document.querySelector('.world-studio-body');
              if(!el || !el.clientHeight) return false;
              return [el,...el.querySelectorAll('aside')].every(e=>
                e.scrollHeight<=e.clientHeight+1 && e.scrollWidth<=e.clientWidth+1);
            }""", timeout=10000)
            self.assertTrue(dialog.locator('canvas:visible').evaluate("""el=>{
              const a=el.getBoundingClientRect();
              return a.width>0 && Math.abs(a.width-a.height)<=1;
            }"""))
            expect(apply).to_be_in_viewport()
            expect(dialog.get_by_role('button',name='Random World',exact=True)).to_be_in_viewport()
            expect(dialog.locator('.world-variation summary')).to_be_in_viewport()

        assert_fits()
        p.set_viewport_size({'width':1280,'height':720})
        assert_fits()
        blend_value=dialog.get_by_label('Blend Width (%) value',exact=True)
        blend_value.fill('35')
        blend_value.press('Tab')
        expect(dialog.get_by_label('Blend Width',exact=True)).to_have_value('35')
        dialog.get_by_role('button',name='Reset Blend Width (%)',exact=True).click()
        expect(blend_value).to_have_value('20')
        radius=dialog.get_by_label('Brush Radius value',exact=True)
        radius.fill('3')
        radius.press('Tab')
        expect(dialog.get_by_label('Brush radius',exact=True)).to_have_value('3')
        dialog.get_by_role('button',name='Reset Brush Radius',exact=True).click()
        expect(radius).to_have_value('0')
        sources.nth(1).click()
        expect(sources.nth(1)).to_have_attribute('aria-pressed','true')
        dialog.get_by_role('button',name='Random World',exact=True).click()
        expect(undo).to_be_enabled()
        undo.click()
        expect(undo).to_be_disabled()
        layout.click()
        expect(undo).to_be_enabled()
        dialog.get_by_role('button',name='Erase',exact=True).click()
        layout.click()
        undo.click()
        dialog.get_by_role('button',name='Preview',exact=True).click()
        expect(preview).to_be_visible(timeout=20000)
        expect(layout).to_be_hidden()
        dialog.get_by_role('button',name='Layout',exact=True).click()
        expect(layout).to_be_visible()
        expect(apply).to_be_enabled()
        apply.click()
        expect(dialog).to_be_hidden()
        self.assertEqual(p.evaluate('Object.keys(JSON.parse(worldTarget().parameters.worldLayout)).length'),1)

        p.get_by_role('button',name='Open World Studio').click()
        p.set_viewport_size({'width':480,'height':480})
        p.wait_for_function("""()=>{
          const el=document.querySelector('.world-studio-body');
          return el && el.scrollHeight>el.clientHeight &&
            el.scrollWidth<=el.clientWidth+2 && getComputedStyle(el).scrollbarWidth==='thin';
        }""",timeout=10000)
        body.evaluate('el=>el.scrollTop=el.scrollHeight')
        self.assertGreater(body.evaluate('el=>el.scrollTop'),0)
        expect(dialog.locator('.world-variation summary')).to_be_in_viewport()
        expect(dialog.get_by_role('button',name='Cancel',exact=True)).to_be_in_viewport()
        dialog.get_by_role('button',name='Cancel',exact=True).click()
        expect(dialog).to_be_hidden()

    def test_biome_studio_pbr_surfaces(self):
        p = self.page
        p.set_viewport_size({'width':1280,'height':720})
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {openAssetStore,prepareTexture}=await import('/src/editor/assets/asset-store.js');
          const {makeThumbnail}=await import('/src/editor/assets/asset-visual.js');
          const {generateTexture}=await import('/src/engine/textures/texture-generator.js');
          const noise=createNode('noise',10,60), id=createNode('biome-designer',300,60);
          s.graph.nodes.find(n=>n.id===noise).parameters.resolution=32;
          if(!connect(noise,'heightmap',id,'heightmap')) throw Error('Could not connect terrain');
          select(id); window.biomePbrTarget=()=>s.graph.nodes.find(n=>n.id===id);
          const {size,maps}=generateTexture({type:'rock',resolution:256});
          const db=await openAssetStore();
          try{
            const assets=[],channels={};
            for(const [key,rgba] of Object.entries(maps)){
              const c=document.createElement('canvas');c.width=c.height=size;
              c.getContext('2d').putImageData(new ImageData(rgba,size),0,0);
              const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));
              const a=await prepareTexture(new File([blob],key+'.png',{type:'image/png'}));
              a.thumbnail=await makeThumbnail(a.blob);assets.push(a);channels[key]=a.id;
            }
            const result=await db.savePbrBundle({name:'Generated Rock',channels,normalConvention:'opengl'},assets);
            if(result.error)throw Error(result.error);
            window.biomePbrId=result.asset.id;
            await db.saveCollection({id:'collection:rock',name:'Rock collection',assetIds:[result.asset.id]});
          }finally{db.close();}
        }""")
        launch=p.get_by_role('button',name='Open Biome Studio')
        launch.click()
        dialog=p.get_by_role('dialog',name='Biome Studio')
        dialog.get_by_label('Distribution mode').select_option('everywhere')
        dialog.get_by_role('button',name='Material',exact=True).click()
        library=dialog.locator('.studio-asset-browser')
        expect(library.get_by_label('Texture set',exact=True)).to_have_count(0)
        library.get_by_role('button',name='Collections',exact=True).click()
        library.get_by_role('button',name='Open collection Rock collection').click()
        expect(library.locator('.asset-card')).to_have_count(1)
        library.get_by_label('Assign Generated Rock').click()
        library.get_by_role('button',name='All assets',exact=True).click()
        expect(dialog.get_by_role('button',name='Biome PBR Set · Generated Rock')).to_be_visible()
        expect(library.locator('.asset-card.assigned')).to_have_count(1)
        dialog.get_by_label('Variation (%) value',exact=True).fill('60')
        dialog.get_by_label('Variation (%) value',exact=True).press('Tab')
        dialog.get_by_label('Macro variation (%) value',exact=True).fill('50')
        dialog.get_by_label('Macro variation (%) value',exact=True).press('Tab')
        if os.environ.get('HANNES_BIOME_PBR_SCREENSHOT'):
            p.screenshot(path=os.environ['HANNES_BIOME_PBR_SCREENSHOT'])
        dialog.get_by_role('button',name='Base surface',exact=True).click()
        library.get_by_label('Assign Generated Rock').click()
        expect(dialog.get_by_role('button',name='Base PBR Set · Generated Rock')).to_be_visible()
        dialog.get_by_label('Base variation (%) value',exact=True).fill('35')
        dialog.get_by_label('Base variation (%) value',exact=True).press('Tab')
        dialog.get_by_label('Base macro variation (%) value',exact=True).fill('45')
        dialog.get_by_label('Base macro variation (%) value',exact=True).press('Tab')
        setup_name=dialog.get_by_label('Biome setup name')
        expect(setup_name).to_be_visible()
        setup_name.fill('Rock region')
        dialog.get_by_role('button',name='Save',exact=True).click()
        expect(dialog.locator('.named-save-status')).to_contain_text('Saved')
        expect(p.locator('dialog[open]')).to_have_count(0)
        expect(setup_name).to_have_value('Rock region')
        dialog.get_by_role('button',name='Remove base texture',exact=True).click()
        expect(dialog.get_by_role('button',name='Base texture · Not assigned')).to_be_visible()
        dialog.get_by_role('button',name='Save',exact=True).click()
        confirmation=p.get_by_role('dialog',name='Overwrite asset')
        expect(confirmation).to_be_visible()
        confirmation.get_by_role('button',name='Cancel',exact=True).click()
        expect(dialog.locator('.named-save-status')).to_contain_text('Overwrite cancelled')
        setup_name.fill('Uncommitted name')
        dialog.get_by_role('button',name='Load',exact=True).click()
        picker=p.locator('#hannes-library-modal')
        expect(picker.locator('.asset-card-selectable').filter(has_text='Rock region')).to_have_count(1)
        picker.locator('.asset-card-selectable').filter(has_text='Rock region').click()
        expect(picker).to_be_hidden()
        expect(setup_name).to_have_value('Rock region')
        # Loading restores the entire draft, not only the active material.
        dialog.get_by_role('button',name='Material',exact=True).click()
        expect(dialog.get_by_role('button',name='Biome PBR Set · Generated Rock')).to_be_visible()
        dialog.get_by_role('button',name='Apply',exact=True).click()
        expect(dialog).to_be_hidden()
        actual=p.evaluate("""async()=>{
          const {execute}=await import('/src/engine/nodes/masks/biome-designer/implementation.js');
          const {projectAssetIds}=await import('/src/editor/project/portable-project.js');
          const {serializeProject,parseProject}=await import('/src/editor/project/project.js');
          const node=window.biomePbrTarget(), keys=['texture','normalMap','roughnessMap','bumpMap','metallicMap','aoMap'];
          const json=serializeProject({nodes:[node],connections:[]},new Map([[node.id,{x:0,y:0}]]));
          const params=parseProject(json).graph.nodes[0].parameters;
          const out=execute({heightmap:{width:2,height:2,data:new Float32Array(4)}},params);
          return {maps:out.terrain.metadata.materialLayers.slice(0,2).every(layer=>keys.every(k=>layer[k]?.startsWith('data:image/png;base64,'))),
            baseId:params.backgroundNormalMapPbrAssetId===window.biomePbrId,
            biomeId:params.biomes[0].normalMapPbrAssetId===window.biomePbrId,
            assets:projectAssetIds({graph:{nodes:[node]}}).size, variation:out.terrain.metadata.materialLayers.slice(0,2).map(l=>[l.textureVariation,l.macroVariation])};
        }""")
        self.assertEqual(actual,{'maps':True,'baseId':True,'biomeId':True,'assets':7,'variation':[[35,45],[60,50]]})
        launch.click()
        dialog.get_by_role('button',name='Material',exact=True).click()
        expect(dialog.get_by_role('button',name='Biome PBR Set · Generated Rock')).to_be_visible()
        library.get_by_label('Asset type').select_option('texture')
        library.get_by_label('Assign albedo.png').click()
        expect(dialog.get_by_role('button',name='Biome texture · albedo.png')).to_be_visible()
        dialog.get_by_role('button',name='Apply',exact=True).click()
        self.assertTrue(p.evaluate("""()=>{const p=window.biomePbrTarget().parameters;
          return !p.biomes[0].normalMap&&!p.biomes[0].pbrSetId&&!!p.backgroundNormalMap}"""))

    def test_biome_studio_connected_workflow(self):
        p = self.page
        p.set_viewport_size({'width': 1920, 'height': 1080})
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {openAssetStore, prepareTexture}=await import('/src/editor/assets/asset-store.js');
          const {makeThumbnail}=await import('/src/editor/assets/asset-visual.js');
          const id=createNode('biome-designer',500,60);
          window.biomeTarget=()=>s.graph.nodes.find(n=>n.id===id);
          const db=await openAssetStore();
          try {
            const blob=await (await fetch('/assets/template-thumbnails/hannes-starter-abyss.png')).blob();
            const texture=await prepareTexture(new File([blob],'Biome Test.png',{type:'image/png'}));
            texture.thumbnail=await makeThumbnail(texture.blob);
            await db.add(texture);
          } finally {db.close();}
          window.connectTerrain=()=>{
            const noise=createNode('noise',10,60), materials=createNode('height-material-layers',250,60);
            s.graph.nodes.find(n=>n.id===noise).parameters.resolution=128;
            if(!connect(noise,'heightmap',materials,'heightmap') || !connect(materials,'heightmap',id,'heightmap'))
              throw Error('Could not connect terrain');
            window.connectBiomeMask=()=>{connect(noise,'heightmap',id,'mask2');select(id);};
            select(id);
          };
        }""")
        launch = p.get_by_role('button',name='Open Biome Studio')
        launch.click()
        dialog = p.get_by_role('dialog',name='Biome Studio')
        preview = dialog.get_by_role('img',name='Connected terrain preview')
        mode = dialog.get_by_label('Distribution mode')
        cards = dialog.locator('.biome-choice')
        distribution_tab = dialog.get_by_role('button',name='Distribution',exact=True)
        material_tab = dialog.get_by_role('button',name='Material',exact=True)
        base = dialog.get_by_role('button',name='Base surface',exact=True)
        library = dialog.locator('.studio-asset-browser')
        expect(distribution_tab).to_have_attribute('aria-pressed','true')
        expect(dialog.locator('.biome-inspector-scope').get_by_role('button',name='Base surface',exact=True)).to_be_visible()
        expect(dialog.locator('.biome-studio-biomes').get_by_role('button',name='Base surface',exact=True)).to_have_count(0)
        expect(dialog.get_by_text('Lower biomes take priority where regions overlap.',exact=True)).to_have_count(0)
        self.assertTrue(dialog.evaluate("""el=>{
          const [load,save]=el.querySelectorAll('.named-save-actions button');
          const a=load.getBoundingClientRect(),b=save.getBoundingClientRect();
          const actions=el.querySelector('.biome-list-actions'), sidebar=el.querySelector('.biome-studio-biomes');
          return Math.abs(a.top-b.top)<1 && Math.abs(a.width-b.width)<1 &&
            parseFloat(getComputedStyle(actions).borderTopWidth)>0 &&
            Math.abs(actions.getBoundingClientRect().bottom-sidebar.getBoundingClientRect().bottom)<2;
        }"""))
        expect(library).to_be_hidden()
        expect(dialog.get_by_text('Connected terrain',exact=True)).to_be_visible()
        expect(dialog.get_by_text('Connect a heightmap to the Biome Designer’s Height input.')).to_be_visible()
        expect(dialog.get_by_role('button',name='Show example',exact=True)).to_have_count(0)
        expect(preview).to_have_count(0)
        expect(dialog.get_by_role('button',name='Surface',exact=True)).to_be_disabled()
        expect(cards.locator('strong')).to_have_text(['Sand','Grass','Rock','Snow'])
        expect(cards.first).to_contain_text('No mask connected')
        expect(dialog.locator('.biome-distribution-hint')).to_contain_text('Choose Height or Slope')
        expect(mode).to_have_value('mask')
        dialog.get_by_role('button',name='Cancel',exact=True).click()

        p.evaluate('window.connectTerrain()')
        launch.click()
        expect(preview).to_be_visible()
        expect(dialog.locator('.biome-preview-caption')).to_contain_text('4 of 4 biomes need a mask')
        # Upstream material colors are preserved for uncovered terrain, rather
        # than incorrectly painting the entire preview with the base color.
        self.assertTrue(preview.evaluate("""canvas=>{
          const data=canvas.getContext('2d').getImageData(0,0,128,128).data;
          for(let i=0;i<data.length;i+=4) if(data[i]!==83 || data[i+1]!==97 || data[i+2]!==75) return true;
          return false;
        }"""))
        p.set_viewport_size({'width':1280,'height':720})
        expect(dialog.get_by_role('button',name='Apply',exact=True)).to_be_in_viewport()
        expect(mode).to_be_in_viewport()
        expect(preview).to_be_in_viewport()
        self.assertTrue(dialog.locator('.biome-studio-workspace').evaluate("""el=>{
          const [list,preview,inspector]=Array.from(el.children,e=>e.getBoundingClientRect());
          return list.right<=preview.left && preview.right<=inspector.left &&
            el.scrollHeight<=el.clientHeight+1 && el.scrollWidth<=el.clientWidth+1;
        }"""))
        mode.select_option('height')
        expect(cards.first).to_contain_text('By height')
        expect(dialog.get_by_label('Minimum value',exact=True)).to_be_visible()
        mode.select_option('slope')
        expect(cards.first).to_contain_text('By slope')
        mode.select_option('everywhere')
        expect(cards.first).to_contain_text('Everywhere')
        expect(dialog.locator('.biome-preview-caption')).to_contain_text('3 of 4 biomes')
        self.assertEqual(preview.evaluate("c=>Array.from(c.getContext('2d').getImageData(64,64,1,1).data)"),[201,180,134,255])
        dialog.get_by_role('button',name='Regions',exact=True).click()
        expect(dialog.get_by_role('button',name='Regions',exact=True)).to_have_attribute('aria-pressed','true')
        self.assertEqual(preview.evaluate("c=>Array.from(c.getContext('2d').getImageData(64,64,1,1).data)"),[201,180,134,255])
        # Inspector tasks are mutually exclusive. Preview remains in sight.
        material_tab.click()
        expect(material_tab).to_have_attribute('aria-pressed','true')
        expect(mode).to_have_count(0)
        expect(library).to_be_visible()
        expect(library.locator('.asset-card').first).to_be_in_viewport(ratio=1)
        expect(preview).to_be_in_viewport()
        expect(dialog.get_by_label('Biome color')).to_be_visible()
        # Extra material controls must scroll without pushing the picker away.
        for height in (600, 720):
            p.set_viewport_size({'width':1280,'height':height})
            macro = dialog.get_by_label('Macro variation (%) value',exact=True)
            macro.scroll_into_view_if_needed()
            expect(macro).to_be_in_viewport(ratio=1)
            expect(library.locator('.asset-card').first).to_be_in_viewport(ratio=1)
            expect(dialog.get_by_role('button',name='Apply',exact=True)).to_be_in_viewport()
        base.click()
        expect(base).to_have_attribute('aria-pressed','true')
        expect(dialog.get_by_role('button',name='Remove biome',exact=True)).to_be_disabled()
        expect(dialog.get_by_text('Incoming terrain materials are used outside biome regions.')).to_be_visible()
        expect(library).to_have_attribute('aria-label','Textures for base surface')
        dialog.get_by_role('button',name='Base texture · Not assigned').click()
        expect(library.get_by_role('searchbox')).to_be_focused()
        dialog.get_by_label('Assign Biome Test.png').click()
        expect(dialog.get_by_role('button',name='Base texture · Library asset')).to_be_visible()
        cards.first.click()
        expect(material_tab).to_have_attribute('aria-pressed','true')
        expect(library).to_have_attribute('aria-label','Textures for Sand')
        expect(dialog.get_by_role('button',name='Biome texture · Not assigned')).to_be_visible()
        expect(library.locator('.asset-card.assigned')).to_have_count(0)
        dialog.get_by_label('Assign Biome Test.png').click()
        expect(dialog.get_by_role('button',name='Biome texture · Biome Test.png')).to_be_visible()
        expect(library.locator('.asset-card.assigned')).to_have_count(1)
        name = dialog.get_by_label('Biome name')
        name.fill('Meadow')
        name.press('Tab')
        expect(cards.first).to_contain_text('Meadow')
        expect(library).to_have_attribute('aria-label','Textures for Meadow')
        distribution_tab.click()
        expect(library).to_be_hidden()
        expect(mode).to_have_value('everywhere')
        expect(preview).to_be_in_viewport()
        dialog.get_by_role('button',name='Apply',exact=True).click()
        expect(dialog).to_be_hidden()
        self.assertEqual(p.evaluate('window.biomeTarget().parameters.biomes[0].distribution.mode'),'everywhere')
        self.assertEqual(p.evaluate('window.biomeTarget().parameters.biomes[0].textureName'),'Biome Test.png')
        self.assertEqual(p.evaluate('window.biomeTarget().parameters.biomes[0].name'),'Meadow')
        self.assertTrue(p.evaluate('Boolean(window.biomeTarget().parameters.backgroundTextureAssetId)'))
        p.evaluate('window.connectBiomeMask()')
        launch.click()
        expect(cards.nth(1)).to_contain_text('Mask connected')
        cards.nth(1).click()
        expect(dialog.locator('.biome-distribution-hint')).to_contain_text('Biome 2 mask connected')
        expect(mode).to_have_value('mask')
        p.set_viewport_size({'width':800,'height':720})
        p.wait_for_function("""()=>{
          const el=document.querySelector('.biome-studio-workspace');
          const [list,preview,inspector]=Array.from(el.children,e=>e.getBoundingClientRect());
          return el.scrollWidth<=el.clientWidth+2 && Math.abs(list.top-preview.top)<=2 &&
            insiderFits();
          function insiderFits(){return inspector.top>=Math.max(list.bottom,preview.bottom)-1 &&
            inspector.width>=el.clientWidth-35;}
        }""",timeout=10000)
        p.set_viewport_size({'width':480,'height':480})
        p.wait_for_function("""()=>{
          const el=document.querySelector('.biome-studio-dialog .material-studio-layout');
          if(!el || el.scrollHeight<=el.clientHeight || el.scrollWidth>el.clientWidth+2) return false;
          const panels=[...el.children].map(c=>c.getBoundingClientRect());
          return panels.every((panel,i)=>i===0 || panel.top>=panels[i-1].bottom-1);
        }""",timeout=10000)
        preview.scroll_into_view_if_needed()
        expect(preview).to_be_in_viewport()
        mode.scroll_into_view_if_needed()
        expect(mode).to_be_in_viewport()
        expect(dialog.get_by_role('button',name='Apply',exact=True)).to_be_in_viewport()
        dialog.get_by_role('button',name='Cancel',exact=True).click()

    def test_group_field_tools(self):
        p = self.page
        p.set_viewport_size(dict(width=1920,height=1080))
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s,positions,navigationStack}=await import('/src/editor/app/state.js');
          const {createGroupFromSelection}=await import('/src/engine/groups/group-authoring.js');
          const {render}=await import('/src/editor/graph/node-view.js');
          const {evaluate}=await import('/src/editor/evaluation/evaluate.js');
          const {navigateToDepth}=await import('/src/editor/groups/group-navigation.js');
          const types=['noise','mask-painter','field-painter','spline','road-path','river-path','output'];
          const ids=types.map((t,i)=>createNode(t,10+220*i,60));
          for(let i=1;i<ids.length;i++)connect(ids[i-1],'heightmap',ids[i],'heightmap');
          const result=createGroupFromSelection(s.graph,s.groups,ids.slice(1,6),'fields','first');
          s.graph={...s.graph,...result.graph}; s.groups=result.groups;
          positions.set('first',{x:300,y:60});
          const second={...structuredClone(result.instance),id:'second'};
          s.graph.nodes.push(second);
          s.graph.connections.find(c=>c.to.node===ids[6]).from.node='second';
          s.graph.connections.push({from:{node:'first',output:'heightmap'},to:{node:'second',input:'input-1'}});
          positions.set('second',{x:560,y:60});
          render();select(ids[6]);evaluate();
          window.target=type=>s.groups[0].nodes.find(n=>n.type===type);
          window.ready=type=>(s.fieldSample || s.padSample)?.node===target(type);
          window.actions=()=>[...document.querySelectorAll('.view-tool[data-target-node]')].map(e=>e.dataset.targetNode);
          window.root=()=>{navigateToDepth(0); select(ids[6])};
          window.instance=()=>navigationStack[0]?.instanceId;
          window.ids=ids;
        }""")
        bar=p.locator('.view-actions')
        expect(bar.locator('.view-tool:visible')).to_have_count(15)
        for index,kind in enumerate(['mask-painter','field-painter','spline','road-path','river-path'],1):
            instance='first' if index%2 else 'second'
            key=instance+'/'+p.evaluate('i=>ids[i]',index)
            bar.locator(f'[data-target-node="{key}"]').click(timeout=7000)
            self.assertEqual(p.evaluate("instance()"),instance)
            p.wait_for_function('t=>ready(t)',arg=kind,timeout=14000)
            p.locator('#three canvas').click()
            p.wait_for_function("""t=>{const p=target(t).parameters;
              return (p.strokes || p.points || p.curves?.[0]?.points)?.length===1}""",arg=kind,timeout=8000)
            p.evaluate('root()')

    def test_group_terrain_tools(self):
        p = self.page
        p.set_viewport_size(dict(width=1920,height=1080))
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s,positions,navigationStack}=await import('/src/editor/app/state.js');
          const {view}=await import('/src/viewer/state.js');
          const {createGroupFromSelection}=await import('/src/engine/groups/group-authoring.js');
          const {render}=await import('/src/editor/graph/node-view.js');
          const {evaluate}=await import('/src/editor/evaluation/evaluate.js');
          const {enterGroup,navigateToDepth}=await import('/src/editor/groups/group-navigation.js');
          const types=['noise','sculpt-layer','crater-stamp','road-path','building-pad','output'];
          const ids=types.map((t,i)=>createNode(t,10+220*i,60));
          for(let i=1;i<ids.length;i++)connect(ids[i-1],'heightmap',ids[i],'heightmap');
          function group(nodes,name,id){
            const result=createGroupFromSelection(s.graph,s.groups,nodes,name,id);
            s.graph={...s.graph,...result.graph}; s.groups=result.groups;
            positions.set(id,{x:300,y:60});
          }
          group(ids.slice(3,5),'sites','inner');
          group([ids[1],ids[2],'inner'],'terrain','outer');
          render();select('outer');evaluate();
          window.path=()=>navigationStack.map(n=>n.instanceId);
          window.params=type=>s.groups.flatMap(g=>g.nodes).find(n=>n.type===type).parameters;
          window.groupPadReady=()=>!!s.padEdit && s.padSample?.node===s.padEdit && !!view.mesh && !!view.heightmap;
          window.goRoot=()=>{navigateToDepth(0); select(ids[5])};
          window.goInside=()=>{enterGroup('terrain','outer');enterGroup('sites','inner');select(ids[4])};
        }""")
        bar=p.locator('.view-actions')
        expect(bar.locator('.view-tool:visible')).to_have_count(9)
        p.evaluate('goInside()')
        expect(p.locator('#pad-edit')).to_be_enabled()
        expect(bar.locator('.view-tool:visible')).to_have_count(9)
        p.evaluate('goRoot()')
        bar.locator('[data-target-node^="outer/inner/"][title^="Building Pad"]').click(timeout=6000)
        self.assertEqual(p.evaluate('path()'),['outer','inner'])
        # Poll a synchronous predicate: Playwright can accept an async predicate
        # immediately even when its resolved value is false. Wait for the mesh too.
        p.wait_for_function("()=>groupPadReady()",timeout=12000)
        p.locator('#three canvas').click()
        p.wait_for_function("()=>params('building-pad').placed",timeout=6000)
        p.click('#undo-action')
        self.assertFalse(p.evaluate("params('building-pad').placed"))
        p.click('#redo-action')
        self.assertTrue(p.evaluate("params('building-pad').placed"))
        p.evaluate('goRoot()')
        bar.locator('[title^="Sculpt Layer"]:visible').click(timeout=6000)
        self.assertEqual(p.evaluate('path()'),['outer'])
        p.wait_for_function("document.querySelector('#graph-status').textContent.includes('Editing terrain')")
        p.locator('#three canvas').click()
        p.wait_for_function("()=>params('sculpt-layer').strokes?.length===1",timeout=6000)
        bar.locator('[title^="Crater Stamp"]:visible').click(timeout=6000)
        p.locator('#three canvas').click()
        p.wait_for_function("()=>params('crater-stamp').x!==0.5",timeout=6000)

    def test_remaining_tool_availability(self):
        p = self.page
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect,disconnectNodePorts}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const output=createNode('output',470,60), noise=createNode('noise',10,60);
          let id;
          window.addTool=type=>{id=createNode(type,240,60);select(id)};
          window.wireTool=()=>connect(id,'heightmap',output,'heightmap');
          window.feedTool=()=>connect(noise,'heightmap',id,'heightmap');
          window.detachTool=side=>disconnectNodePorts(id,side);
          window.selectOutput=()=>select(output);
          window.selectTool=()=>select(id);
        }""")
        for kind,selector,required in [
            ('crater-stamp','#terrain-crater-enable',True),
            ('mask-painter','#terrain-sculpt-enable',True),
            ('field-painter','#terrain-sculpt-enable',False),
            ('spline','#pad-edit',False),
        ]:
            with self.subTest(kind=kind):
                p.mouse.move(1,1)
                p.evaluate('t=>addTool(t)',kind)
                toggle=p.locator(selector)
                button=toggle if kind=='spline' else toggle.locator('..')
                def disabled():
                    expect(button).to_be_visible()
                    expect(toggle).to_be_disabled()
                    expect(button).to_have_css('opacity','0.45')
                    if kind=='spline':
                        expect(toggle).to_have_attribute('aria-pressed','false')
                    else:
                        self.assertFalse(toggle.is_checked())
                if required:
                    disabled()
                else:
                    expect(toggle).to_be_enabled()
                p.evaluate('wireTool()')
                if required:
                    disabled()
                    p.evaluate('selectOutput()')
                    expect(p.locator('.connected-tool button')).to_be_disabled()
                    p.evaluate('selectTool();feedTool()')
                expect(toggle).to_be_enabled()
                expect(button).to_have_css('background-color','rgb(56, 47, 36)')
                p.wait_for_function("document.querySelector('#graph-status').textContent.includes('Ready')")
                button.click()
                expect(button).to_have_css('background-color','rgb(141, 199, 163)')
                if required:
                    p.evaluate("detachTool('inputs')")
                    disabled()
                    p.evaluate("feedTool()")
                    expect(toggle).to_be_enabled()
                p.evaluate("detachTool('outputs')")
                if kind=='crater-stamp':
                    disabled()
                else:
                    expect(toggle).to_be_enabled()
                p.evaluate("selectOutput()")
                expect(p.locator('.view-tool:visible')).to_have_count(5)

    def test_mask_tools_without_terrain_output(self):
        p = self.page
        p.set_viewport_size(dict(width=1920,height=1080))
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect,disconnectNodePorts}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {view}=await import('/src/viewer/state.js');
          const n=createNode('noise',10,60);
          let id, out;
          const gameIds=new Map();
          window.addGame=t=>{id=createNode(t,260,60);gameIds.set(t,id);connect(n,'heightmap',id,'heightmap');select(id)};
          window.target=()=>s.graph.nodes.find(n=>n.id===id);
          window.localReady=()=>s.padSample?.node===target() && !!view.heightmap && !s.snapshotPreview;
          window.resetView=()=>!view.heightmap && !s.snapshotPreview;
          window.hasOutput=()=>s.graph.nodes.some(n=>n.type==='output');
          window.useMask=t=>{id=gameIds.get(t);out ||= createNode('output',540,60);connect(id,'mask',out,'heightmap');select(id)};
          window.maskReady=()=>s.snapshotPreview && view.heightmap===s.snapshotPreview &&
            s.snapshotPreview.data.some(x=>x>0) && s.graph.connections.filter(c=>c.from.node===id).every(c=>c.from.output==='mask');
          window.maskEditing=()=>s.padSample?.node===target() && s.snapshotPreview && view.heightmap!==s.snapshotPreview &&
            view.heightmap?.metadata?.operation===target().type;
          window.detachOutput=()=>disconnectNodePorts(id,'outputs');
        }""")
        for kind in ['road-path','river-path','building-pad']:
            with self.subTest(kind=kind):
                p.evaluate('t=>addGame(t)',kind)
                expect(p.locator('#pad-edit')).to_be_enabled()
                p.click('#pad-edit')
                p.wait_for_function('()=>localReady()',timeout=20000)
                self.assertFalse(p.evaluate('hasOutput()'))
                expect(p.locator('#graph-status')).to_contain_text('Local editing preview')
                box=p.locator('#three canvas').bounding_box()
                x,y=box['x']+box['width']/2,box['y']+box['height']/2
                if kind=='building-pad':
                    p.mouse.click(x,y)
                    p.wait_for_function('()=>target().parameters.placed && localReady()',timeout=20000)
                else:
                    for count,offset in enumerate([-54,54],1):
                        p.mouse.click(x+offset,y)
                        p.wait_for_function('n=>target().parameters.points.length===n && localReady()',arg=count,timeout=20000)
                p.click('#pad-edit')
                p.wait_for_function('()=>resetView()')
                self.assertFalse(p.evaluate('hasOutput()'))
        # A mask-only connection is a real project output, never the temporary terrain surface.
        for kind in ['road-path','river-path','building-pad']:
            with self.subTest(mask_only=kind):
                p.evaluate('t=>useMask(t)',kind)
                p.wait_for_function('()=>maskReady()',timeout=20000)
                expect(p.locator('#pad-edit')).to_be_enabled()
                p.click('#pad-edit')
                p.wait_for_function('()=>maskEditing()',timeout=20000)
                p.click('#pad-edit')
                p.wait_for_function('()=>maskReady()',timeout=20000)
                expect(p.locator('#graph-status')).not_to_contain_text('Local editing preview')
        p.evaluate('detachOutput()')
        expect(p.locator('#pad-edit')).to_be_enabled()
        p.click('#pad-edit')
        p.wait_for_function('()=>localReady()',timeout=20000)
        p.click('#pad-edit')
        p.wait_for_function('()=>resetView()')

    def test_game_design_r2_placement_and_mask_outputs(self):
        p=self.page
        p.set_viewport_size(dict(width=1920,height=1080))
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {view}=await import('/src/viewer/state.js');
          const source=createNode('noise',10,60), n=createNode('transform',150,60), ids=new Map();
          Object.assign(s.graph.nodes.find(n0=>n0.id===n).parameters,{scale:0,offset:.5});
          connect(source,'heightmap',n,'heightmap');
          const {Vector3}=await import('/vendor/three-0.160.0/three.module.js');
          window.r2Project=([u,v])=>{
            const q=new Vector3(u*2-1,0,v*2-1).applyMatrix4(view.mesh.matrixWorld).project(view.camera);
            const box=view.renderer.domElement.getBoundingClientRect();
            return [box.left+(q.x+1)*box.width/2,box.top+(1-q.y)*box.height/2];
          };
          let current,out;
          window.addR2=type=>{
            current=createNode(type,260,60);ids.set(type,current);
            const params=s.graph.nodes.find(n=>n.id===current).parameters;
            if(type==='settlement') Object.assign(params,{width:3,length:3,spacing:1,transition:.2,maxSlope:90,count:3});
            connect(n,'heightmap',current,'heightmap');select(current);
          };
          window.r2Node=()=>s.graph.nodes.find(n=>n.id===current);
          window.r2Ready=()=>s.padSample?.node===r2Node() && !!view.heightmap;
          window.r2Local=()=>r2Ready()&&!s.snapshotPreview;
          window.r2Mask=type=>{current=ids.get(type);out ||= createNode('output',540,60);connect(current,'mask',out,'heightmap');select(current)};
          window.r2Output=()=>!!s.snapshotPreview&&view.heightmap===s.snapshotPreview&&s.snapshotPreview.data.some(x=>x>0);
          window.r2EditingMask=()=>r2Ready()&&s.snapshotPreview&&view.heightmap!==s.snapshotPreview;
          window.r2Pads=()=>view.heightmap?.metadata?.settlementPads?.length??0;
        }""")
        for kind in ['exclusion-zone','bridge-anchors','settlement']:
            with self.subTest(kind=kind):
                p.evaluate('t=>addR2(t)',kind)
                expect(p.locator('#pad-edit')).to_be_enabled()
                p.click('#pad-edit')
                p.wait_for_function('()=>r2Local()',timeout=20000)
                coords=[(.2,.5),(.8,.5)] if kind=='bridge-anchors' else [(.2,.2),(.8,.2),(.8,.8),(.2,.8)]
                for count,coord in enumerate(coords,1):
                    p.mouse.click(*p.evaluate('uv=>r2Project(uv)',coord))
                    p.wait_for_function('n=>r2Node().parameters.points.length===n&&r2Local()',arg=count,timeout=20000)
                if kind=='settlement':
                    p.wait_for_function('()=>r2Pads()>0',timeout=20000)
                    expect(p.locator('#pad-hint')).to_contain_text('sites placed')
                if kind=='bridge-anchors':
                    p.mouse.click(*p.evaluate("r2Project([.5,.5])"))
                    self.assertEqual(p.evaluate('r2Node().parameters.points.length'),2)
                grip=p.locator('[data-grip="point"][data-index="0"]')
                expect(grip).to_be_visible(timeout=12000)
                initial=p.evaluate('r2Node().parameters.points')
                pos=grip.bounding_box()
                a,b=pos['x']+pos['width']/2,pos['y']+pos['height']/2
                p.mouse.move(a,b);p.mouse.down()
                x,y=p.evaluate('r2Project([.30,.35])')
                p.mouse.move(x,y,steps=4);p.mouse.up()
                p.wait_for_function('old=>JSON.stringify(r2Node().parameters.points)!==JSON.stringify(old)&&r2Local()',arg=initial,timeout=20000)
                p.click('#undo-action')
                p.wait_for_function('old=>JSON.stringify(r2Node().parameters.points)===JSON.stringify(old)',arg=initial)
                # Re-enter after undo if the history restore has exited placement.
                if p.locator('#pad-edit').get_attribute('aria-pressed')=='true':
                    p.click('#pad-edit')
                p.wait_for_function("""async()=>!(await import('/src/viewer/state.js')).view.heightmap""")
        for kind in ['exclusion-zone','bridge-anchors','settlement']:
            with self.subTest(mask_only=kind):
                p.evaluate('t=>r2Mask(t)',kind)
                p.wait_for_function('()=>r2Output()',timeout=20000)
                p.click('#pad-edit')
                p.wait_for_function('()=>r2EditingMask()',timeout=20000)
                p.click('#pad-edit')
                p.wait_for_function('()=>r2Output()',timeout=20000)

    def test_settlement_status_without_output_and_after_parameter_changes(self):
        p=self.page
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {evaluate}=await import('/src/editor/evaluation/evaluate.js');
          const n=createNode('noise',10,60), t=createNode('transform',150,60), id=createNode('settlement',350,60);
          const params=i=>s.graph.nodes.find(n=>n.id===i).parameters;
          Object.assign(params(t),{scale:0,offset:.5});
          connect(n,'heightmap',t,'heightmap');connect(t,'heightmap',id,'heightmap');
          window.settlementTest={s,id,params,select,evaluate,connect,createNode};
          select(id);
        }""")
        status=p.locator('#settlement-status')
        expect(p.get_by_role('spinbutton',name='Max slope (°)',exact=True)).to_have_value('30')
        expect(status).to_contain_text('three boundary points')
        p.evaluate("""()=>{const {params,id,evaluate}=settlementTest;Object.assign(params(id),{points:[{x:.2,y:.2},{x:.8,y:.2},{x:.8,y:.8},{x:.2,y:.8}],count:3});evaluate()}""")
        # Update selected node's actual properties, not merely the overlay.
        expect(status).to_contain_text('3 / 3 sites placed',timeout=20000)
        p.evaluate("""()=>{const {params,id,evaluate}=settlementTest;Object.assign(params(id),{width:50,length:50,transition:10});evaluate()}""")
        expect(status).to_contain_text('0 / 3 sites placed',timeout=20000)
        expect(status).to_contain_text('Max slope')
        p.evaluate("""()=>{const {params,id,evaluate}=settlementTest;Object.assign(params(id),{width:8,length:6,transition:1});evaluate()}""")
        expect(status).to_contain_text('3 / 3 sites placed',timeout=20000)
        self.assertTrue(p.evaluate("!settlementTest.s.snapshotPreview"))
        p.evaluate("""()=>{const {id,connect,createNode,select}=settlementTest;const o=createNode('output',560,60);connect(id,'heightmap',o,'heightmap');select(id)}""")
        expect(status).to_contain_text('3 / 3 sites placed',timeout=20000)
        p.wait_for_function('()=>!!settlementTest.s.snapshotPreview',timeout=20000)
        p.evaluate("""()=>{const {s,id,evaluate}=settlementTest;s.graph.nodes.find(n=>n.id===id).bypassed=true;evaluate()}""")
        expect(status).to_contain_text('bypassed')

    def test_sculpt_availability(self):
        p = self.page
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect,disconnectNodePorts}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const layer=createNode('sculpt-layer',240,60);
          window.attachOutput=()=>{
            const output=createNode('output',470,60);
            connect(layer,'heightmap',output,'heightmap');
            select(layer);
          };
          window.attachInput=()=>{
            const noise=createNode('noise',10,60);
            connect(noise,'heightmap',layer,'heightmap');
            select(layer);
          };
          window.detach=direction=>disconnectNodePorts(layer,direction);
        }""")
        button = p.locator('#view-brush label')
        toggle = p.locator('#terrain-sculpt-enable')
        def unavailable():
            self.assertTrue(button.is_visible())
            self.assertTrue(toggle.is_disabled())
            self.assertFalse(toggle.is_checked())
            self.assertFalse(p.locator('#terrain-sculpt-controls').is_visible())
            expect(button).to_have_css('opacity','0.45')
        unavailable()
        p.evaluate('attachOutput()')
        unavailable()
        p.evaluate('attachInput()')
        expect(toggle).to_be_enabled()
        expect(button).to_have_css('background-color','rgb(56, 47, 36)')
        button.click()
        expect(button).to_have_css('background-color','rgb(141, 199, 163)')
        p.evaluate("detach('inputs')")
        unavailable()
        p.evaluate('attachInput()')
        expect(toggle).to_be_enabled()
        p.evaluate("detach('outputs')")
        unavailable()

    def test_connected_terrain_tools(self):
        p = self.page
        p.set_viewport_size(dict(width=1920,height=1080))
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const chain=['noise','sculpt-layer','crater-stamp','road-path','road-path','building-pad','output'];
          const ids=chain.map((_,i)=>i).reverse().map(i=>createNode(chain[i],10+210*i,40)).reverse();
          for(let i=1;i<ids.length;i++)connect(ids[i-1],'heightmap',ids[i],'heightmap');
          const extra=createNode('building-pad',10,360);
          s.graph.nodes.find(n=>n.id===ids[3]).title='North road';
          window.pick=i=>select(ids[i]);
          window.tools=()=>[...document.querySelectorAll('.view-tool[data-target-node]')]
            .filter(b=>b.offsetWidth).map(b=>ids.indexOf(b.dataset.targetNode));
          window.targetIndex=()=>ids.indexOf(s.padEdit?.id);
          window.pick(6);
        }""")
        p.wait_for_function("document.querySelector('#graph-status').textContent.includes('Ready')")
        self.assertEqual(p.evaluate("tools()"),[5,4,3,2,1])
        bar=p.locator('.view-actions')
        # Force the actual contextual strip into horizontal overflow. Overlay
        # scrollbars may paint over content without reducing clientHeight.
        bar.evaluate("(el)=>{el.style.width='220px';el.scrollLeft=el.scrollWidth}")
        p.wait_for_function("()=>{const el=document.querySelector('#preview-panel .view-actions');return el.scrollWidth>el.clientWidth && el.scrollLeft>0}")
        clearance=bar.evaluate('''el=>{
          const tool=[...el.querySelectorAll('.view-tool[data-target-node]')].filter(b=>b.offsetWidth).at(-1);
          const rect=el.getBoundingClientRect(), button=tool.getBoundingClientRect();
          const scale=rect.height/el.offsetHeight;
          const style=getComputedStyle(el);
          const remaining=el.clientHeight-el.clientTop-(button.bottom-rect.top)/scale;
          const x=(button.left+button.right)/2,y=button.bottom-3*scale;
          return {remaining,padding:parseFloat(style.paddingBottom),width:button.width/scale,
                  clickable:tool.contains(document.elementFromPoint(x,y))};
        }''')
        self.assertGreaterEqual(clearance['padding'],12)
        self.assertGreaterEqual(clearance['remaining'],11)
        self.assertGreaterEqual(clearance['width'],31)
        self.assertTrue(clearance['clickable'])
        # Restore the normal strip before exercising contextual tool activation.
        bar.evaluate("(el)=>{el.style.removeProperty('width');el.scrollLeft=0}")
        road=bar.get_by_title('Road / Path 2 · North road',exact=True)
        road.click()
        self.assertEqual(p.evaluate('targetIndex()'),3)
        self.assertEqual(p.evaluate('tools()'),[5,4,3,2,1])
        bar.get_by_title('Road / Path 1',exact=True).click()
        self.assertEqual(p.evaluate('targetIndex()'),4)
        bar.get_by_title('Crater Stamp',exact=True).click()
        self.assertTrue(p.is_checked('#terrain-crater-enable'))
        self.assertEqual(p.evaluate('targetIndex()'),-1)
        bar.get_by_title('Sculpt Layer',exact=True).first.click()
        self.assertTrue(p.is_checked('#terrain-sculpt-enable'))
        self.assertFalse(p.is_checked('#terrain-crater-enable'))
        p.evaluate('pick(0)')
        self.assertEqual(p.evaluate("tools()"),[])
        self.assertFalse(p.is_checked('#terrain-sculpt-enable'))
        p.evaluate('pick(3)')
        self.assertEqual(p.evaluate("tools()"),[3,2,1])

    def test_spline_surface(self):
        p = self.page
        canvas = self.field_scene("spline")
        p.click('#pad-edit')
        p.wait_for_function("()=>ready() && !!tint()")
        box=canvas.bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        for i,(dx,dy) in enumerate([(-70,0),(0,30),(70,0)]):
            p.mouse.click(x+dx,y+dy)
            p.wait_for_function("n=>ready() && document.querySelectorAll('#pad-overlay circle').length===n",arg=i+1)
        p.wait_for_function("()=>tint()?.material.uniforms.field.value.image.data.some(v=>v>0)")
        handle=p.locator('#pad-overlay circle').nth(1).bounding_box()
        before=p.evaluate("target().parameters.curves[0].points[1]")
        p.mouse.move(handle['x']+handle['width']/2,handle['y']+handle['height']/2)
        p.mouse.down()
        p.mouse.move(x,y-18,steps=4)
        p.mouse.up()
        p.wait_for_function("v=>ready() && target().parameters.curves[0].points[1].x!==v",arg=before['x'])
        p.click('#pad-edit')
        p.wait_for_function("()=>!!normal()")
        p.click('#undo-action')
        p.wait_for_function("v=>target().parameters.curves[0].points[1].x===v",arg=before['x'])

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

    def test_mask_surface(self):
        p = self.page
        canvas = self.field_scene("mask-painter")
        p.click('#view-brush label')
        p.wait_for_function("()=>ready() && !!tint()")
        self.assertEqual(p.input_value('#terrain-sculpt-mode'),'paint')
        box=canvas.bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        p.mouse.move(x-45,y)
        p.mouse.down()
        p.mouse.move(x+45,y,steps=6)
        p.mouse.up()
        p.wait_for_function("()=>ready() && target().parameters.strokes?.length>1 && tint()?.material.uniforms.field.value.image.data.some(v=>v>0)")
        count=p.evaluate("target().parameters.strokes.length")
        p.keyboard.press("Escape")
        p.wait_for_function("()=>!!normal()")
        p.click('#undo-action')
        p.wait_for_function("()=>!target().parameters.strokes?.length")
        p.click('#redo-action')
        p.wait_for_function("n=>target().parameters.strokes?.length===n",arg=count)

    def test_field_surface(self):
        p = self.page
        canvas = self.field_scene("field-painter","height",False)
        p.click('#view-brush label')
        p.wait_for_function("()=>ready() && !tint()")
        canvas.click()
        p.wait_for_function("()=>ready() && target().parameters.strokes?.[0]?.mode==='raise'")
        p.click('#view-brush label')
        p.wait_for_function("()=>!!normal()")

    def test_design_tokens_and_focus(self):
        p = self.page
        green = 'rgb(141, 199, 163)'
        dialog_bg = 'rgb(25, 38, 49)'
        dialog_border = 'rgb(82, 107, 126)'

        def focus_ring(control):
            # Keyboard modality is required: pointer focus intentionally
            # does not always display an outline.
            p.keyboard.press('Tab')
            control.focus()
            expect(control).to_be_focused()
            expect(control).to_have_css('outline-width', '2px')
            expect(control).to_have_css('outline-style', 'solid')
            expect(control).to_have_css('outline-color', green)

        p.reload()
        enter = p.locator('#hannes-startup-enter')
        expect(enter).to_be_enabled(timeout=30000)
        focus_ring(enter)
        expect(p.locator('#hannes-startup')).to_have_css('z-index', '99999')
        enter.press('Enter')
        expect(p.locator('#hannes-startup')).to_be_hidden(timeout=30000)
        focus_ring(p.locator('#node-palette-search'))
        p.click('#project-actions-menu summary')
        focus_ring(p.locator('#project-settings-action'))
        p.click('#project-settings-action')
        focus_ring(p.locator('#settings-tab-app'))
        p.click('#project-settings-close')

        p.click('#toggle-node-palette')
        library = p.locator('#hannes-library-modal')
        dialog = library.locator('.hannes-library-dialog')
        expect(dialog).to_be_visible()
        expect(dialog).to_have_css('background-color', dialog_bg)
        expect(dialog).to_have_css('border-top-color', dialog_border)
        expect(library).to_have_css('z-index', '3500')
        focus_ring(library.locator('#hannes-library-search'))
        # A token override must reach the actual dialog, not just the root.
        p.evaluate("document.documentElement.style.setProperty('--hannes-dialog-bg','#20303d')")
        expect(dialog).to_have_css('background-color', 'rgb(32, 48, 61)')
        p.evaluate("document.documentElement.style.removeProperty('--hannes-dialog-bg')")
        expect(dialog).to_have_css('background-color', dialog_bg)
        p.keyboard.press('Escape')
        expect(library).to_be_hidden()

        p.evaluate("""async()=>{const {createNode}=await import('/src/editor/graph/model.js');
            const {select}=await import('/src/editor/graph/selection.js');
            select(createNode('height-material-layers',300,100));}""")
        p.get_by_role('button', name='Open Material Studio', exact=True).click()
        studio = p.get_by_role('dialog', name='Material Studio', exact=True)
        expect(studio).to_have_css('background-color', dialog_bg)
        expect(studio).to_have_css('border-top-color', dialog_border)
        expect(p.locator('.material-studio-overlay')).to_have_css('z-index', '3000')
        focus_ring(studio.get_by_label('Name', exact=True))
        p.keyboard.press('Escape')
        expect(studio).to_be_hidden()

        p.click('#academy-open')
        academy = p.locator('#hannes-academy')
        # Shared window chrome overrides the Academy's base reader surface
        # (also in 1.9.3). Editorial cards and sage accents remain distinct.
        expect(academy).to_have_css('background-color', dialog_bg)
        expect(academy.locator('.academy-path').first).to_have_css('background-color', 'rgb(32, 46, 50)')
        expect(academy.locator('.academy-eyebrow').first).to_have_css('color', 'rgb(168, 199, 174)')
        expect(academy).to_have_css('z-index', '1100')
        p.keyboard.press('Escape')
        expect(p.locator('#hannes-academy')).to_be_hidden()
        expect(p.locator('#hannes-mascot')).to_have_css('z-index', '2147483645')
        # Warning surface belongs to an intentional separate status palette.
        notice = p.locator('.hannes-error-notice')
        expect(notice).to_have_css('border-top-color', 'rgb(150, 123, 86)')
        expect(notice.locator('button')).to_have_css('background-color', 'rgb(48, 48, 43)')

    def test_control_geometry_and_quick_start_preference(self):
        p = self.page
        for width, height in [(1920,1080), (1366,768), (1280,720)]:
            p.set_viewport_size(dict(width=width,height=height))
            for selector in ('#project-actions-menu summary', '#snapshots-action',
                             '#terrain-material', '#terrain-reset', '#node-palette-search',
                             '.node-palette-item .node-favorite-toggle'):
                expect(p.locator(selector).first).to_have_css('height','32px')
            if width >= 1366:
                self.assertEqual(p.locator('#snapshots-action').bounding_box()['y'],
                                 p.locator('#auto-arrange').bounding_box()['y'])
        p.click('#quick-blank')
        p.reload()
        p.click('#hannes-startup-enter')
        expect(p.locator('#hannes-startup')).to_be_hidden(timeout=30000)
        expect(p.locator('#quick-start')).to_be_hidden()
        p.click('#project-actions-menu summary')
        p.click('#project-settings-action')
        expect(p.locator('#settings-panel-project select').first).to_have_css('height','32px')
        expect(p.locator('#settings-panel-project #quick-toggle')).to_have_count(0)
        p.click('#settings-tab-app')
        expect(p.locator('#settings-panel-app #quick-toggle')).not_to_be_checked()
        expect(p.locator('#quick-toggle')).to_have_css('width','16px')
        p.check('#quick-toggle')
        p.click('#project-settings-close')
        expect(p.locator('#quick-start')).to_be_visible()


    def test_snapshot_retention_and_export(self):
        p = self.page
        confirm = 'dialog.library-form-dialog[open] button[type=submit]'
        def create(name):
            p.fill('#snapshot-name', name)
            p.click('#snapshot-create')
        def settings():
            p.click('#project-actions-menu summary')
            p.click('#project-settings-action')
        settings()
        p.select_option('#project-terrain-resolution','512')
        p.select_option('#snapshot-limit','3')
        p.click('#project-settings-close')
        p.click('#snapshots-action')
        create('Initial terrain')
        p.click('.snapshot-protect')
        create('Erosion test')
        create('Material study')
        create('Green hills')
        p.click('dialog[open] .hannes-template-actions button:first-child')
        titles = p.locator('.snapshot-entry strong')
        expect(titles).to_have_text(['Material study','Erosion test','Initial terrain'])
        create('Green hills')
        p.click(confirm)
        expect(titles).to_have_text(['Green hills','Material study','Initial terrain'])
        p.click('#snapshot-clean')
        checks = p.locator('.snapshot-entry input')
        expect(checks.last).to_be_disabled()
        for i in [0,1]:
            checks.nth(i).check()
        p.click('#snapshot-delete')
        p.click(confirm)
        expect(titles).to_have_text(['Initial terrain'])
        with p.expect_download() as save:
            p.locator('.snapshot-actions button').nth(1).click()
        data = json.loads(save.value.path().read_text(encoding="utf-8"))
        self.assertNotIn('snapshots',data)
        self.assertEqual(data['settings']['terrainResolution'],512)
        p.click('#snapshot-close')
        p.click('#project-actions-menu summary')
        with p.expect_download() as save:
            p.click('#save-project')
        path = save.value.path()
        data = json.loads(path.read_text(encoding="utf-8"))
        self.assertEqual((data['format'], data['version']), ('hannes-project', 3))
        self.assertEqual(data['snapshots'][0]['project']['layout'], 0)
        self.assertTrue(data['snapshots'][0]['protected'])
        p.click('#project-actions-menu summary')
        p.click('#new-project')
        p.locator('#terrain-wizard').get_by_role('button',name='Empty project',exact=True).click()
        p.click(confirm)
        badge = p.locator('#snapshots-badge')
        expect(badge).to_have_text('0')
        p.click('#undo-action')
        expect(badge).to_have_text('1')
        p.click('#redo-action')
        expect(badge).to_have_text('0')
        p.set_input_files('#project-file',str(path))
        p.get_by_role('dialog',name='Replace project').get_by_role('button',name='Replace',exact=True).click()
        expect(badge).to_have_text('1')
        settings()
        expect(p.locator('#project-terrain-resolution')).to_have_value('512')
        p.select_option('#snapshot-limit','1')
        p.select_option('#snapshot-policy','replace')
        p.click('#project-settings-close')
        p.click('#snapshots-action')
        expect(p.locator('#snapshot-create')).to_be_disabled()
        p.click('.snapshot-protect')
        create('Replacement')
        expect(titles).to_have_text(['Replacement'])
        p.click('#snapshot-close')
        settings()
        p.select_option('#snapshot-policy','stop')
        p.click('#project-settings-close')
        p.click('#snapshots-action')
        expect(p.locator('#snapshot-create')).to_be_disabled()

    def test_properties_alignment(self):
        p = self.page
        # Probe each default inspector and a few controls hidden behind mode choices.
        for width in (1920,1366,1280):
            p.set_viewport_size(dict(width=width,height=1080))
            issues = p.evaluate("""async () => {
                const {listOperations} = await import('/src/engine/nodes/registry.js');
                const {editorState:s} = await import('/src/editor/app/state.js');
                const {renderNodeProperties} = await import('/src/editor/properties/node-properties.js');
                const {authoringParameters} = await import('/src/editor/project/terrain-resolution.js');
                const {DEFAULT_MATERIAL_LAYERS} = await import('/src/engine/materials/layer-parameters.js');
                const pane = document.querySelector('#node-properties'), failures = [];
                const cases = listOperations().map(op=>[op.type,{}]);
                cases.push(['slope-mask',{units:'Degrees'}],['curve-remap',{mode:'anchors'}],['combine',{operation:'blend'}],
                    ['combine',{operation:'smoothstep'}],['remap',{mode:'manual'}],
                    ['stylized-material',{palette:'Custom',style:'Toon'}]);
                for (const type of ['height-material-layers','pbr-material-layers','procedural-material-distribution'])
                    cases.push([type,{layers:structuredClone(DEFAULT_MATERIAL_LAYERS)}]);
                for (const [type,overrides] of cases) {
                    const node = {id:'probe',type,parameters:{...authoringParameters(type),...overrides}};
                    s.graph.nodes=[node]; s.selected=node.id;
                    renderNodeProperties(node.id,pane);
                    for (const d of pane.querySelectorAll('details')) d.open=true;
                    await Promise.resolve();
                    const bounds=pane.getBoundingClientRect();
                    const title=pane.querySelector('input[type=text]').getBoundingClientRect();
                    for(const row of pane.querySelectorAll('.property-compact-field')) {
                        if(!row.getClientRects().length)continue;
                        const label=row.querySelector(':scope > .property-caption'), field=row.querySelector(':scope > .property-field-row, :scope > input');
                        if(label && field && getComputedStyle(row).gridTemplateColumns.split(' ').length===2 && label.getBoundingClientRect().right>field.getBoundingClientRect().left+1)
                            failures.push([type,'label/control overlap',label.textContent]);
                        const slider=row.querySelector('input[type=range]'), number=row.querySelector('input[type=number]');
                        if(slider&&number&&slider.getBoundingClientRect().right>number.getBoundingClientRect().left+1)
                            failures.push([type,'slider/value order',label?.textContent]);
                    }
                    for (const help of pane.querySelectorAll('.compact-help')) {
                        if(help.parentElement.firstChild!==help)
                            failures.push([type,'help must precede caption',help.getAttribute('aria-label')]);
                    }
                    for (const row of pane.querySelectorAll('.material-layer-field')) {
                        if(!row.getClientRects().length) continue;
                        const label=row.querySelector(':scope > span:first-child'), field=row.querySelector(':scope > .property-field-row, :scope > input, :scope > select');
                        if(label && field && row.clientWidth>=150) {
                            const a=label.getBoundingClientRect(),b=field.getBoundingClientRect();
                            if(getComputedStyle(row).display!=='grid'||a.right>b.left+1||Math.abs((a.top+a.bottom-b.top-b.bottom)/2)>3)
                                failures.push([type,'layer label/control alignment',label.textContent]);
                        }
                    }
                    for (const el of pane.querySelectorAll('button,input,select,textarea,canvas')) {
                        if (!el.getClientRects().length) continue;
                        const r=el.getBoundingClientRect();
                        if(r.left<bounds.left-1 || r.right>title.right+1 || r.width<1)
                            failures.push([type,'bounds',el.outerHTML.slice(0,90)]);
                        if(el.matches('.property-reset') && !el.closest('.material-layer-property') &&
                            (Math.abs(r.right-title.right)>1 || r.width!==32 || r.height!==32))
                            failures.push([type,'reset',r.width,r.height]);
                        if(el.matches('input:not([type=checkbox],[type=radio]),select') && r.height!==32)
                            failures.push([type,'field height',r.height]);
                    }
                }
                return failures;
            }""")
            self.assertEqual(issues, [], str(width))

    def test_properties_interaction(self):
        p = self.page
        p.fill('#node-palette-search','combine')
        p.press('#node-palette-search','Enter')
        check = p.locator('#inspector-field-clamp')
        expect(check).to_be_checked()
        p.click('label[for=inspector-field-clamp]')
        expect(check).not_to_be_checked()
        p.click('.property-boolean .property-reset')
        expect(check).to_be_checked()
        p.select_option('#inspector-field-operation','blend')
        expect(p.locator('#inspector-field-blend')).to_be_visible()
        p.locator('[data-combine-blend] input[type=range]').press('Home')
        expect(p.locator('#inspector-field-blend')).to_have_value('0')
        p.click('[data-combine-blend] .property-reset')
        expect(p.locator('#inspector-field-blend')).to_have_value('0.5')
        if os.environ.get('HANNES_PROPERTIES_SCREENSHOT'):
            p.locator('#props-panel').screenshot(path=os.environ['HANNES_PROPERTIES_SCREENSHOT'])
        p.wait_for_function("""() => {
            const m=document.querySelector('#hannes-mascot .hannes-character').getBoundingClientRect();
            const r=document.querySelector('#node-properties').getBoundingClientRect();
            return m.right<=r.left || m.bottom<=r.top || m.left>=r.right || m.top>=r.bottom;
        }""",timeout=5000)

    def test_group_navigation_retains_terrain_and_only_refreshes_visible_views(self):
        p = self.page
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createGroupFromSelection}=await import('/src/engine/groups/group-authoring.js');
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {editorState:s,scheduler,positions}=await import('/src/editor/app/state.js');
          const {render}=await import('/src/editor/graph/node-view.js');
          const {evaluate}=await import('/src/editor/evaluation/evaluate.js');
          const {enterGroup,navigateToDepth}=await import('/src/editor/groups/group-navigation.js');
          const n=createNode('noise',10,60), r=createNode('remap',250,60), o=createNode('output',490,60);
          s.graph.nodes.find(x=>x.id===n).parameters.resolution=256;
          connect(n,'heightmap',r,'heightmap'); connect(r,'heightmap',o,'heightmap');
          const grouped=createGroupFromSelection(s.graph,s.groups,[n,r],'terrain-group','terrain-instance');
          s.graph={...s.graph,...grouped.graph}; s.groups=grouped.groups;
          positions.set('terrain-instance',{x:10,y:60});
          render(); evaluate();
          window.__groupView={s,scheduler,n,enter:()=>enterGroup('terrain-group','terrain-instance'),
            leave:()=>navigateToDepth(0), evaluate, batches:[]};
        }""")
        status=p.locator('#graph-status')
        expect(status).to_contain_text('Ready',timeout=60000)
        expect(p.locator('#compare-view')).to_be_hidden()
        p.evaluate("""()=>{
          const t=window.__groupView; t.main=t.s.snapshotPreview;
          const send=t.scheduler.send;
          t.scheduler.send=message=>{if(message.jobs)t.batches.push(message.jobs.map(j=>j.key));send(message);};
          t.enter();t.leave();
        }""")
        expect(status).to_contain_text('Ready')
        self.assertEqual(p.evaluate('__groupView.batches'),[])
        self.assertTrue(p.evaluate('__groupView.s.snapshotPreview===__groupView.main'))
        p.evaluate('__groupView.enter()')
        expect(status).to_contain_text('Editing terrain-group')
        nid=p.evaluate('__groupView.n')
        node=p.locator(f'#nodes-layer .graph-node[data-id="{nid}"]')
        node.locator('.preview-toggle').click()
        expect(node.locator('.node-preview canvas')).to_be_visible(timeout=60000)
        expect(status).to_contain_text('Editing terrain-group')
        self.assertEqual(p.evaluate('__groupView.batches'),[[f'preview:{nid}']])
        pixels=node.locator('.node-preview canvas').evaluate('c=>c.toDataURL()')
        p.evaluate('()=>{const t=__groupView;t.batches.length=0;t.leave();t.enter();}')
        expect(node.locator('.node-preview canvas')).to_be_visible()
        self.assertEqual(node.locator('.node-preview canvas').evaluate('c=>c.toDataURL()'),pixels)
        self.assertEqual(p.evaluate('__groupView.batches'),[])
        self.assertTrue(p.evaluate('__groupView.s.snapshotPreview===__groupView.main'))
        # A committed terrain edit must still recalculate. Rapid navigation
        # while it is in flight must not send another main batch.
        p.evaluate("""()=>{
          const t=__groupView;
          t.s.groups.find(g=>g.id==='terrain-group').nodes.find(n=>n.id===t.n).parameters.seed++;
          t.evaluate();t.leave();t.enter();t.leave();
        }""")
        expect(status).to_contain_text('Ready',timeout=60000)
        self.assertEqual(p.evaluate('__groupView.batches.flat().filter(k=>k==="main").length'),1)
        self.assertFalse(p.evaluate('__groupView.s.snapshotPreview===__groupView.main'))
        self.assertTrue(p.evaluate('__groupView.batches.flat().every(k=>!k.startsWith("compare:"))'))
        # Showing the previously hidden comparison requests only its two
        # outputs, not the already generated terrain.
        p.evaluate("""()=>{const t=__groupView;t.batches.length=0;t.main=t.s.snapshotPreview;
            document.getElementById('toggle-compare').click();}""")
        expect(p.locator('#compare-view')).to_be_visible()
        expect(p.locator('#compare-before-status')).to_have_text('256 × 256',timeout=60000)
        expect(status).to_contain_text('Ready',timeout=60000)
        self.assertEqual(p.evaluate('__groupView.batches'),[['compare:before','compare:after']])
        self.assertTrue(p.evaluate('__groupView.s.snapshotPreview===__groupView.main'))
        p.evaluate("""()=>{const t=__groupView;t.batches.length=0;
            document.getElementById('toggle-compare').click();
            document.getElementById('toggle-compare').click();}""")
        expect(p.locator('#compare-before-status')).to_have_text('256 × 256')
        self.assertEqual(p.evaluate('__groupView.batches'),[])

    def test_node_preview_does_not_dispatch_main_or_comparison(self):
        p = self.page
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const source=createNode('noise',10,60), output=createNode('output',300,60);
          if (!connect(source,'heightmap',output,'heightmap')) throw Error("Could not connect terrain");
        }""")
        expect(p.locator('#graph-status')).to_contain_text('Ready', timeout=60000)
        node_id = p.evaluate("""async () => {
            const {editorState,scheduler,previews}=await import('/src/editor/app/state.js');
            if (!editorState.snapshotPreview || scheduler.busy) throw Error('Main not ready');
            const node=editorState.graph.nodes.find(n=>n.type==='noise');
            if (!node) throw Error('Expected noise generator');
            window.__previewDispatches=[];
            window.__previewMain=editorState.snapshotPreview;
            const send=scheduler.send;
            scheduler.send=message=>{
                if (message.jobs) window.__previewDispatches.push(message.jobs.map(j=>j.key));
                send(message);
            };
            return node.id;
        }""")
        node = p.locator(f'#nodes-layer .graph-node[data-id="{node_id}"]')
        # The example may open a preview initially. Close it before measuring.
        toggle = node.locator('.preview-toggle')
        if 'Preview on' in toggle.inner_text():
            toggle.click()
            expect(p.locator('#graph-status')).to_contain_text('Ready', timeout=60000)
        p.evaluate('window.__previewDispatches.length=0')
        toggle.click()
        expect(node.locator('.node-preview canvas')).to_be_visible(timeout=60000)
        expect(p.locator('#graph-status')).to_contain_text('Ready', timeout=60000)
        self.assertEqual(p.evaluate('window.__previewDispatches'), [[f'preview:{node_id}']])
        self.assertTrue(p.evaluate("""async()=>{
            const {editorState}=await import('/src/editor/app/state.js');
            return editorState.snapshotPreview===window.__previewMain;
        }"""))
        p.evaluate('window.__previewDispatches.length=0')
        toggle.click()
        expect(node.locator('.node-preview')).to_have_count(0)
        expect(p.locator('#graph-status')).to_contain_text('Ready')
        self.assertEqual(p.evaluate('window.__previewDispatches'), [])

    def test_experimental_evaluation_setting(self):
        p = self.page

        def open_app_settings():
            p.click('#project-actions-menu summary')
            p.click('#project-settings-action')
            p.click('#settings-tab-app')

        open_app_settings()
        toggle = p.locator('#settings-panel-app #cancel-outdated-calculations')
        expect(toggle).not_to_be_checked()
        expect(toggle).to_have_accessible_name('Cancel outdated calculations (experimental)')
        toggle.check()
        self.assertEqual(p.evaluate("localStorage.getItem('hannes-cancel-superseded-evaluations-v1')"), 'true')
        expect(p.locator('#evaluation-cache-budget')).to_be_visible()
        p.click('#project-settings-close')
        p.reload()
        p.click('#hannes-startup-enter')
        p.wait_for_selector('#hannes-startup', state='hidden')
        open_app_settings()
        expect(toggle).to_be_checked()
        toggle.uncheck()
        self.assertEqual(p.evaluate("localStorage.getItem('hannes-cancel-superseded-evaluations-v1')"), 'false')
        p.click('#project-settings-close')

    def test_toolbar_and_recovery_settings(self):
        p = self.page
        badge = p.locator('#snapshots-badge')
        expect(badge).to_have_text('0')
        expect(p.locator('#project-actions-menu #snapshots-action, #recovery-action')).to_have_count(0)
        p.click('#snapshots-action')
        p.fill('#snapshot-name','Blank')
        p.click('#snapshot-create')
        expect(badge).to_have_text('1')
        p.click('#snapshot-list .snapshot-actions button:last-child')
        p.click('dialog[open] button[type=submit]')
        expect(badge).to_have_text('0')
        p.keyboard.press('Escape')
        def settings():
            p.click('#project-actions-menu summary')
            p.click('#project-settings-action')
            p.click('#settings-tab-project')
        settings()
        p.select_option('#recovery-interval','5')
        p.select_option('#recovery-limit','5')
        p.select_option('#recovery-limit','1')
        p.click('dialog.library-form-dialog[open] .hannes-template-actions button:first-child')
        expect(p.locator('#recovery-limit')).to_have_value('5')
        p.uncheck('#recovery-enabled')
        expect(p.locator('#recovery-interval')).to_be_disabled()
        p.click('#project-settings-close')
        p.reload()
        p.click('#hannes-startup-enter')
        p.wait_for_selector('#hannes-startup',state='hidden')
        settings()
        expect(p.locator('#recovery-enabled')).not_to_be_checked()
        expect(p.locator('#recovery-interval')).to_have_value('5')
        expect(p.locator('#recovery-limit')).to_have_value('5')

    def test_script_named_save_workflow(self):
        p=self.page
        p.set_viewport_size({'width':1280,'height':720})
        p.click('#quick-blank')
        node_id=p.evaluate("""async()=>{
          const {createNode}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const id=createNode('script-heightmap',100,100);
          select(id);
          return id;
        }""")
        permission=p.get_by_role('dialog',name='Run Script Nodes?')
        # A disconnected script with no visible preview must not execute just
        # because Compare is hidden. Explicitly request its inline preview.
        expect(p.locator('#graph-status')).to_contain_text('Add a Terrain Output')
        expect(permission).to_be_hidden()
        p.locator(f'#nodes-layer .graph-node[data-id="{node_id}"] .preview-toggle').click()
        expect(permission).to_be_visible()
        permission.get_by_role('button',name='Run listed scripts').click()
        expect(permission).to_be_hidden()
        p.get_by_role('button',name='Open Script Editor').click()
        d=p.get_by_role('dialog',name='Script Editor')
        name=d.get_by_label('Script name',exact=True)
        description=d.get_by_label('Script description',exact=True)
        source=d.get_by_label('JavaScript source')
        expect(name).to_be_visible()
        expect(description).to_be_visible()
        # The right-hand inspector scrolls independently; the code and footer stay fixed.
        for label in ('Add parameter','Add input','Add output'):
            d.get_by_role('button',name=label,exact=True).click()
        settings=d.locator('.script-editor-settings')
        settings.evaluate('el=>el.scrollTop=0')
        # Overlay scrollbars must not cover the inspector controls.
        self.assertEqual(settings.evaluate("el=>getComputedStyle(el).overflowX"), 'hidden')
        self.assertTrue(settings.evaluate("el=>getComputedStyle(el).scrollbarGutter.includes('stable')"))
        self.assertGreaterEqual(settings.evaluate("el=>parseFloat(getComputedStyle(el).paddingRight)"), 16)
        self.assertTrue(settings.evaluate("el=>el.scrollWidth <= el.clientWidth + 1"))
        resolution=d.get_by_label('Resolution',exact=True)
        slider=d.get_by_label('Resolution slider',exact=True)
        reset=d.get_by_label('Reset resolution',exact=True)
        expect(resolution).to_have_css('text-align','right')
        expect(resolution).to_have_css('appearance','textfield')
        expect(slider).to_have_css('accent-color','rgb(135, 185, 241)')
        self.assertTrue(d.locator('.script-resolution-controls').evaluate("""el=>{
            const [slider,value,reset]=Array.from(el.children,c=>c.getBoundingClientRect());
            const row=el.getBoundingClientRect();
            const panel=el.closest('.script-editor-settings').getBoundingClientRect();
            return slider.width>0 && slider.right<=value.left && value.right<=reset.left
                && reset.right<=row.right+1 && panel.right-reset.right>=12;
        }"""))
        expect(reset).to_be_visible()
        settings.evaluate('el=>el.scrollTop=0')
        before=source.bounding_box()
        settings.evaluate('el=>el.scrollTop=el.scrollHeight')
        self.assertGreater(settings.evaluate('el=>el.scrollTop'),0)
        self.assertEqual(source.bounding_box(),before)
        expect(source).to_be_in_viewport()
        expect(d.get_by_role('button',name='Update Source',exact=True)).to_be_in_viewport()
        self.assertEqual(d.locator('.script-editor-layout').evaluate('el=>el.scrollTop'),0)
        settings.evaluate('el=>el.scrollTop=0')
        # Remove the temporary cards so the existing source-save workflow remains unchanged.
        d.get_by_role('button',name='Remove output and its connections').click()
        d.get_by_role('button',name='Remove input and its connections').click()
        d.get_by_role('button',name='Remove parameter').click()
        name.fill('Saved Gradient')
        description.fill('Original description')
        source.fill('return x;')
        d.get_by_role('button',name='Save',exact=True).click()
        expect(d.locator('.named-save-status')).to_contain_text('Saved')
        expect(p.locator('dialog[open]')).to_have_count(0)
        source.fill('return y;')
        name.fill('SAVED GRADIENT')
        d.get_by_role('button',name='Save',exact=True).click()
        expect(d.locator('.named-save-status')).to_contain_text('Name already exists')
        name.fill('Temporary name')
        description.fill('Changed description')
        d.get_by_role('button',name='Load',exact=True).click()
        library=p.locator('#hannes-library-modal')
        library.locator('#hannes-library-search').fill('Saved Gradient')
        entry=library.locator('.library-entry').filter(has_text='Saved Gradient')
        expect(entry).to_have_count(1)
        entry.get_by_role('button',name='Load source',exact=True).click()
        p.get_by_role('dialog',name='Replace script source').get_by_role('button',name='Replace source',exact=True).click()
        expect(library).to_be_hidden()
        expect(name).to_have_value('Saved Gradient')
        expect(description).to_have_value('Original description')
        expect(source).to_have_value('return x;')
        name.fill('Second Gradient')
        d.get_by_role('button',name='Save',exact=True).click()
        expect(d.locator('.named-save-status')).to_contain_text('Saved')
        self.assertEqual(p.evaluate("""async()=>{const {readScripts}=await import('/src/editor/library/script-library.js');return readScripts(localStorage).map(s=>[s.title,s.source]);}"""),[['Saved Gradient','return x;'],['Second Gradient','return x;']])
        p.keyboard.press('Escape')
        warning=p.get_by_role('dialog',name='Discard changes?')
        warning.get_by_role('button',name='Cancel',exact=True).click()
        expect(source).to_have_value('return x;')
        d.get_by_role('button',name='Close',exact=True).click()
        warning.get_by_role('button',name='Discard',exact=True).click()
        expect(d).to_be_hidden()

    def test_preset_and_learning(self):
        p = self.page
        p.locator('#quick-examples button').nth(1).click()
        expect(p.locator('#graph-status')).to_contain_text('Ready', timeout=20000)
        p.keyboard.press('Shift+l')
        lesson = p.locator('.related-lessons button').first
        expect(lesson).to_contain_text('Noise')
        lesson.click()
        expect(p.locator('#hannes-academy article')).to_contain_text('Noise')
        p.click('#hannes-academy [data-close]')
        p.click('.related-lessons summary')
        p.click('.parameter-presets summary')
        name=p.get_by_label('Preset name',exact=True)
        expect(name).to_be_visible()
        expect(p.locator('.parameter-presets button:nth-child(2)')).to_be_disabled()
        name.fill('My valley')
        p.click('.parameter-presets button:nth-child(2)')
        expect(p.locator('dialog[open]')).to_have_count(0)
        expect(p.locator('.parameter-presets .named-save-status')).to_contain_text('Saved')
        p.click('.parameter-presets button:nth-child(2)')
        expect(p.locator('.parameter-presets .named-save-status')).to_contain_text('Choose a different preset name')
        expect(p.locator('.parameter-presets select')).to_have_value('2')
        numeric = p.locator('#node-properties input[type=number]')
        original = numeric.nth(2).input_value()
        p.select_option('.parameter-presets select','1')
        p.click('.parameter-presets button:first-child')
        expect(numeric.nth(2)).to_have_value('8')
        expect(p.locator('.preset-changes')).to_have_text('Already applied')
        p.select_option('.parameter-presets select','2')
        p.click('.parameter-presets button:first-child')
        expect(name).to_have_value('My valley')
        expect(numeric.nth(2)).to_have_value(original)
        p.click('#undo-action')
        expect(numeric.nth(2)).to_have_value('8')

    def test_workflow_keys_and_preview(self):
        p = self.page
        p.keyboard.press('/')
        search = p.locator('#node-palette-search')
        expect(search).to_be_focused()
        search.fill('dunes')
        search.press('Shift+P')
        expect(search).to_have_value('dunesP')
        search.fill('dunes')
        search.press('Enter')
        search.press('Escape')
        search.press('Escape')
        p.keyboard.press('Shift+p')
        expect(p.locator('.parameter-presets select')).to_be_visible()
        p.select_option('.parameter-presets select', '1')
        expect(p.locator('.preset-changes')).to_contain_text('→')
        p.click('.parameter-presets button:first-child')
        expect(p.locator('.preset-changes')).to_have_text('Already applied')
        expect(p.locator('.parameter-presets button:first-child')).to_be_disabled()
        frequency = p.locator('#inspector-field-frequency')
        frequency.fill('9')
        frequency.press('Tab')
        expect(p.locator('.preset-changes')).to_contain_text('9 → 6')
        p.click('.parameter-presets button:first-child')
        expect(frequency).to_have_value('6')
        expect(p.locator('.preset-changes')).to_have_text('Already applied')
        # Applying a preset rebuilds Properties. Scroll before clicking, since
        # an inspector scroll deliberately dismisses any open help panel.
        help_button = p.locator('#node-properties button[aria-label="Help: Asymmetry"]')
        help_button.scroll_into_view_if_needed()
        help_button.evaluate("""button => new Promise(resolve => {
            button.scrollIntoView({block: 'center', behavior: 'instant'});
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        })""")
        help_button.click()
        expect(help_button).to_have_attribute('aria-expanded', 'true')
        expect(p.locator('.parameter-help-grid canvas')).to_have_count(2)
        expect(p.locator('.parameter-help-popover')).to_contain_text('Default')
        p.keyboard.press('Escape')
        with p.expect_download(timeout=60000) as download:
            p.keyboard.press('Control+s')
        data = json.loads(download.value.path().read_text(encoding='utf-8'))
        self.assertEqual(data['graph']['nodes'][0]['parameters']['frequency'],6)

    def test_recent_and_illustrations(self):
        p = self.page
        p.fill('#node-palette-search','dunes')
        p.press('#node-palette-search','Enter')
        p.press('#node-palette-search','Escape')
        recent = p.locator('details[data-category="Recent"]')
        recent.locator('summary').click()
        expect(recent.locator('.node-palette-item')).to_contain_text('Dune Generator')
        p.click('#node-properties button[aria-label*="Frequency"]')
        expect(p.locator('.parameter-help-grid canvas')).to_have_count(2)

    def test_recovery_compare_and_present(self):
        p = self.page
        p.locator('#quick-examples button').first.click()
        expect(p.locator('#graph-status')).to_contain_text('Ready',timeout=20000)
        p.click('#snapshots-action')
        p.fill('#snapshot-name','Ridges')
        p.click('#snapshot-create')
        p.click('#compare-snapshots')
        slider = p.locator('.review-dialog input[type=range]')
        slider.press('Home')
        expect(slider).to_have_value('0')
        p.keyboard.press('Escape')
        p.click('#snapshot-close')
        p.click('#present-terrain')
        expect(p.locator('#terrain-presentation canvas')).to_be_visible()
        expect(p.locator('#hannes-mascot')).to_be_hidden()
        p.keyboard.press('Escape')
        expect(p.locator('#preview-panel #three canvas')).to_be_visible()
        expect(p.locator('#hannes-mascot')).to_be_visible()
        p.wait_for_function('document.querySelector("#recovery-last").dataset.time')
        p.wait_for_timeout(1200)
        p.reload()
        p.click('#hannes-startup-enter')
        p.wait_for_selector('#hannes-startup',state='hidden')
        p.click('#recovery-hint')
        expect(p.locator("#settings-panel-project")).to_be_visible()
        p.click('.drafts button:first-of-type')
        expect(p.locator('#nodes-layer > .graph-node')).to_have_count(5)
        expect(p.locator('#graph-status')).to_contain_text('Ready',timeout=20000)
        self._assert_quick_terrain(p, ['ridged-mountains','gaussian-blur','height-material-layers','remap','terrain-output-simple'])
        p.click('#snapshots-action')
        expect(p.locator('#snapshot-list')).to_contain_text('Ridges')
        expect(p.locator("#snapshots-badge")).to_have_text("1")

    def test_terrain_wizard_creates_editable_project(self):
        p=self.page
        p.click('#quick-wizard')
        wizard=p.locator('#terrain-wizard')
        expect(wizard).to_be_visible()
        expect(wizard.locator('.wizard-profile')).to_have_count(8)
        wizard.locator('.wizard-profile').filter(has_text='River valley').click()
        wizard.get_by_role('button',name='Next',exact=True).click()
        expect(wizard.locator('.wizard-preview-status')).to_contain_text('Draft: 128 × 128')
        def picture(): return wizard.locator('.wizard-preview canvas').evaluate('c=>c.toDataURL()')
        before=picture()
        p.fill('#wizard-seed','12345')
        expect(wizard.get_by_role('button',name='Next',exact=True)).to_be_enabled(timeout=10000)
        self.assertNotEqual(before,picture())
        p.fill('#wizard-seed','-1')
        expect(wizard.get_by_role('button',name='Next',exact=True)).to_be_disabled()
        p.fill('#wizard-seed','12345')
        p.select_option('#wizard-resolution','512')
        p.select_option('#wizard-surface','Clay')
        expect(wizard.get_by_role('button',name='Next',exact=True)).to_be_enabled(timeout=10000)
        wizard.get_by_role('button',name='Next',exact=True).click()
        expect(wizard.locator('.wizard-node-chain')).to_contain_text('River Path')
        expect(wizard.locator('.wizard-node-chain')).to_contain_text('Stylized Material')
        wizard.get_by_role('button',name='Back',exact=True).click()
        expect(p.locator('#wizard-seed')).to_have_value('12345')
        expect(p.locator('#wizard-resolution')).to_have_value('512')
        wizard.get_by_role('button',name='Next',exact=True).click()
        wizard.get_by_role('button',name='Create project',exact=True).click()
        expect(wizard).to_be_hidden()
        expect(p.locator('#graph-status')).to_contain_text('Ready',timeout=30000)
        state=p.evaluate("""async()=>{
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {getProjectSettings}=await import('/src/editor/project/project-actions.js');
          const {view}=await import('/src/viewer/state.js');
          return {types:s.graph.nodes.map(n=>n.type),seed:s.graph.nodes[0].parameters.seed,
            resolution:getProjectSettings().terrainResolution,width:view.heightmap.width,groups:s.groups.length};
        }""")
        self.assertEqual(state,{'types':['noise','transform','river-path','stylized-material','terrain-output-simple'],'seed':12345,'resolution':512,'width':512,'groups':0})
        # The wizard cannot replace an existing graph until explicitly confirmed.
        p.click('#project-actions-menu summary')
        p.click('#new-project')
        wizard.get_by_role('button',name='Empty project',exact=True).click()
        p.get_by_role('dialog',name='Replace graph').get_by_role('button',name='Cancel',exact=True).click()
        expect(wizard).to_be_visible()
        expect(p.locator('#nodes-layer > .graph-node')).to_have_count(5)
        wizard.get_by_role('button',name='Next',exact=True).click()
        p.keyboard.press('Escape')
        expect(wizard).to_be_hidden()
        expect(p.locator('#nodes-layer > .graph-node')).to_have_count(5)
        p.click('#undo-action')
        expect(p.locator('#nodes-layer > .graph-node')).to_have_count(0)
        p.click('#redo-action')
        expect(p.locator('#nodes-layer > .graph-node')).to_have_count(5)
        expect(p.locator('#graph-status')).to_contain_text('Ready',timeout=30000)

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

    def test_quick_start(self):
        p = self.page
        cards = p.locator('#quick-examples button')
        expect(cards).to_have_count(3)
        expected = [
            ('Quiet Ridges',['ridged-mountains','gaussian-blur','height-material-layers','remap','terrain-output-simple']),
            ('Emerald Valley',['noise','river-carving','remap','height-material-layers','remap','terrain-output-simple']),
            ('Clay Island',['island-archipelago','gaussian-blur','stylized-material','remap','terrain-output-simple']),
        ]
        for i, (name, types) in enumerate(expected):
            expect(cards.nth(i)).to_contain_text(name)
            cards.nth(i).click()
            expect(p.locator('#quick-start')).to_be_hidden()
            expect(p.locator('#nodes-layer > .graph-node')).to_have_count(len(types))
            expect(p.locator('#graph-status')).to_contain_text('Ready', timeout=20000)
            self._assert_quick_terrain(p,types)
            p.locator('#undo-action').click()
            expect(p.locator('#quick-start')).to_be_visible()
            expect(p.locator('#nodes-layer > .graph-node')).to_have_count(0)
        expect(p.locator('#quick-lesson')).to_have_count(0)
        wizard=p.locator('#quick-wizard')
        expect(wizard).to_be_visible()
        self.assertLess(wizard.bounding_box()['y'],cards.first.bounding_box()['y'])
        self.assertGreaterEqual(wizard.bounding_box()['height'],48)
        p.locator('#academy-open').click()
        expect(p.locator('#hannes-academy')).to_be_visible()
        expect(p.locator('#hannes-academy')).to_contain_text('Your First Terrain')
        p.locator('#hannes-academy [data-close]').click()
        p.locator('#quick-blank').click()
        expect(p.locator('#quick-start')).to_be_hidden()
        expect(p.locator('#workspace-actions-menu #quick-toggle')).to_have_count(0)
        p.click('#project-actions-menu summary')
        p.click('#project-settings-action')
        expect(p.locator('#settings-panel-project #quick-toggle')).to_have_count(0)
        p.click('#settings-tab-app')
        expect(p.locator('#settings-panel-app #quick-toggle')).not_to_be_checked()
        p.check('#quick-toggle')
        p.click('#project-settings-close')
        expect(p.locator('#quick-start')).to_be_visible()

    def test_palette_search(self):
        p = self.page
        search = p.locator('#node-palette-search')
        expect(p.locator('.node-category[open]')).to_have_count(0)
        search.fill('erosion')
        results = p.locator('.node-search-results .node-palette-item')
        expect(results).to_have_count(5)
        expect(results.last).to_be_visible()
        results.first.locator('.node-favorite-toggle').click()
        expect(results).to_have_count(5)
        search.fill('erosion hydraulic')
        expect(results.first).to_contain_text('Hydraulic Erosion')
        search.press('Escape')
        expect(p.locator('.node-category[open]')).to_have_count(0)
        generators=p.locator('.node-category[data-category="Generators"]')
        generators.locator('summary').click()
        expect(generators.locator('summary')).to_be_visible()
        expect(generators).to_have_attribute('open','')
        search.fill('noise')
        expect(results.first).to_contain_text('Noise')
        search.press('Enter')
        expect(p.locator('#nodes-layer > .graph-node')).to_have_count(1)
        expect(p.locator('#quick-start')).to_be_hidden()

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

    def test_godot_mesh_layout_export(self):
        p = self.page
        p.click('#quick-blank')
        output = p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const source=createNode('noise',10,60), output=createNode('output',300,60);
          if (!connect(source,'heightmap',output,'heightmap')) throw Error("Could not connect terrain");
          return output;
        }""")
        expect(p.locator('#graph-status')).to_contain_text('Ready', timeout=20000)
        dialog = self._open_node_export(output)
        choice = dialog.get_by_label('Export type')
        self.assertEqual(choice.locator('option').evaluate_all("items=>items.map(i=>i.value)"), ['maps','godot','outputs'])
        expect(choice).to_have_value('maps')
        dialog.evaluate("el=>el.dataset.smokeIdentity='same-dialog'")
        choice.select_option('godot')
        expect(dialog).to_have_attribute('data-smoke-identity','same-dialog')
        layout = dialog.get_by_label('Mesh layout')
        expect(layout).to_have_value('1')
        expect(layout.locator('option')).to_have_count(5)
        hint = dialog.get_by_text('Chunks can use Godot LOD and culling independently.', exact=False)
        expect(hint).to_be_hidden()
        layout.select_option('8')
        expect(hint).to_be_visible()
        layout.select_option('1')
        expect(hint).to_be_hidden()
        layout.select_option('16')
        dialog.get_by_label('Generate static collision').uncheck()
        with p.expect_download(timeout=60000) as download:
            dialog.get_by_role('button', name='Export', exact=True).click()
        self.assertEqual(download.value.suggested_filename, 'Terrain.glb')
        data = download.value.path().read_bytes()
        self.assertEqual(data[:4], b'glTF')
        length = int.from_bytes(data[12:16], 'little')
        model = json.loads(data[20:20+length])
        self.assertEqual(len(model['meshes']), 256)
        self.assertTrue(all(not node['name'].endswith('-col') for node in model['nodes']))
        expect(p.locator('#graph-status')).to_contain_text('256 terrain meshes', timeout=20000)
        dialog = self._open_node_export(output)
        choice = dialog.get_by_label('Export type')
        expect(choice).to_have_value('maps')
        choice.select_option('godot')
        expect(dialog.get_by_label('Mesh layout')).to_have_value('1')
        choice.select_option('maps')
        expect(dialog.get_by_label('Package name')).to_have_value('Terrain')
        for channel in ['Albedo', 'Normal', 'Bump', 'Roughness']:
            dialog.get_by_label(channel, exact=True).uncheck()
        with p.expect_download(timeout=60000) as download:
            dialog.get_by_role('button', name='Export', exact=True).click()
        with ZipFile(download.value.path()) as archive:
            manifest = json.loads(archive.read('manifest.json'))
            self.assertTrue(any(f['path'].endswith('.png') for f in manifest['files']))

    def test_context_export_modes(self):
        p = self.page
        p.click('#quick-blank')
        nodes = p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const source=createNode('noise',10,60);
          const simple=createNode('terrain-output-simple',300,60);
          const seamless=createNode('seamless-terrain-output',300,360);
          const material=createNode('height-material-layers',10,360);
          const pbr=createNode('pbr-material-layers',10,680);
          for (const id of [simple,seamless,material,pbr]) connect(source,'heightmap',id,'heightmap');
          return {source,simple,seamless,material,pbr};
        }""")
        for key, modes in [('source',['outputs']), ('simple',['simple','godot','outputs']),
                           ('seamless',['outputs','godot']), ('material',['outputs','preset']),
                           ('pbr',['outputs','preset'])]:
            dialog = self._open_node_export(nodes[key])
            choice = dialog.get_by_label('Export type')
            self.assertEqual(choice.locator('option').evaluate_all("items=>items.map(i=>i.value)"), modes)
            expect(choice).to_have_value(modes[0])
            if key == 'simple':
                initial=dialog.bounding_box()
                footer=dialog.locator('.hannes-export-buttons').bounding_box()
                # Switch away before the async preview can touch the next mode.
                choice.select_option('godot')
                expect(dialog.get_by_label('Mesh layout')).to_be_visible()
                expect(dialog.get_by_role('button',name='Export',exact=True)).to_be_enabled()
                self.assertEqual(dialog.bounding_box(),initial)
                self.assertEqual(dialog.locator('.hannes-export-buttons').bounding_box(),footer)
                choice.select_option('simple')
                expect(dialog.get_by_label('Heightmap Format')).to_be_visible()
                expect(dialog.get_by_role('button',name='Export',exact=True)).to_be_enabled(timeout=30000)
                self.assertEqual(dialog.bounding_box(),initial)
                self.assertEqual(dialog.locator('.hannes-export-buttons').bounding_box(),footer)
                with p.expect_download(timeout=60000) as download:
                    dialog.get_by_role('button',name='Export',exact=True).click()
                with ZipFile(download.value.path()) as archive:
                    self.assertEqual(json.loads(archive.read('manifest.json'))['assetType'], 'heightmap')
            elif key in ('source','material','seamless'):
                if key == 'material':
                    choice.select_option('preset')
                with p.expect_download(timeout=60000) as download:
                    dialog.get_by_role('button',name='Export',exact=True).click()
                with ZipFile(download.value.path()) as archive:
                    manifest = json.loads(archive.read('manifest.json'))
                    self.assertEqual(manifest['assetType'], 'material-preset' if key == 'material' else 'node-output')
                    if key == 'material':
                        self.assertIn('material.json',archive.namelist())
            else:
                dialog.get_by_role('button',name='Cancel').click()
            expect(dialog).to_be_hidden()

    def test_game_design_workshop(self):
        p = self.page
        p.click('#quick-blank')
        p.evaluate("""document.dispatchEvent(new CustomEvent('hannes:open-academy',
            {detail:{lesson:'game-design-roads-and-pads'}}))""")
        academy = p.locator('#hannes-academy')
        expect(academy).to_contain_text('Roads and Building Sites')
        expect(academy.locator('button[data-template]')).to_have_count(3)
        for node, label in [('building-pad','Pad mask'), ('road-path','Road mask')]:
            academy.locator(f'button[data-node="{node}"]').click()
            book = p.locator('#hannes-node-handbook article')
            expect(book).to_contain_text(label)
            book.locator('[data-lesson="game-design-roads-and-pads"]').click()
        academy.locator('[data-template="mountain-road"]').click()
        entry = p.locator('#hannes-library-modal .library-entry').filter(has_text='Mountain Road').first
        expect(entry).to_be_visible()
        entry.locator('img').evaluate('(img)=>img.decode()')
        entry.get_by_role('button', name='Insert nodes', exact=True).click()
        expect(p.locator('#graph-status')).to_contain_text('Ready', timeout=20000)
        self.assertEqual(p.evaluate("""async()=>{
          const {editorState:s}=await import('/src/editor/app/state.js');
          return s.graph.nodes.map(n=>n.type);
        }"""), ['noise','road-path','building-pad','remap','terrain-output-simple'])

    def test_game_design_r2_academy(self):
        p = self.page
        p.click('#quick-blank')
        p.evaluate("""document.dispatchEvent(new CustomEvent('hannes:open-academy',
            {detail:{lesson:'game-design-regions-and-crossings'}}))""")
        academy = p.locator('#hannes-academy')
        expect(academy).to_contain_text('Protected Areas, Crossings and Settlements')
        expect(academy.locator('button[data-template]')).to_have_count(3)
        for node, label in [('exclusion-zone','Allowed area mask'),('bridge-anchors','Anchor mask'),('settlement','Building mask')]:
            academy.locator(f'button[data-node="{node}"]').click()
            book=p.locator('#hannes-node-handbook article')
            expect(book).to_contain_text(label)
            book.locator('[data-lesson="game-design-regions-and-crossings"]').click()
        academy.locator('[data-template="meadow-settlement"]').click()
        entry=p.locator('#hannes-library-modal .library-entry').filter(has_text='Meadow Settlement')
        expect(entry).to_be_visible()
        entry.get_by_role('button',name='Insert nodes',exact=True).click()
        expect(p.locator('#graph-status')).to_contain_text('Ready',timeout=20000)
        self.assertEqual(p.evaluate("""async()=>{
          const {view}=await import('/src/viewer/state.js');
          return view.heightmap.metadata.settlementPads.length;
        }"""),8)

    def test_game_design_r2_templates(self):
        for template, name, types in [
            ('protected-area','Protected Area',['noise','exclusion-zone','heightmap-to-layer-map','remap','output']),
            ('river-crossing','River Crossing',['noise','transform','river-path','bridge-anchors','remap','terrain-output-simple']),
            ('meadow-settlement','Meadow Settlement',['noise','transform','settlement','remap','terrain-output-simple']),
        ]:
            with self.subTest(template=template):
                # Each recipe starts with a genuinely empty editor, not the previous graph.
                context=self.browser.new_context(viewport={'width':1600,'height':1000})
                try:
                    p=context.new_page()
                    p.on('pageerror',lambda error:self.errors.append(str(error)))
                    p.goto(self.url)
                    p.locator('#hannes-startup-enter').click(timeout=30000)
                    p.click('#quick-blank')
                    p.evaluate("""id=>document.dispatchEvent(new CustomEvent('hannes:browse-academy-template',
                      {detail:{id:'hannes-starter-'+id}}))""",template)
                    entry=p.locator('#hannes-library-modal .library-entry').filter(has_text=name)
                    expect(entry).to_have_count(1)
                    entry.locator('img').evaluate('(img)=>img.decode()')
                    entry.get_by_role('button',name='Insert nodes',exact=True).click()
                    expect(p.locator('#graph-status')).to_contain_text('Ready',timeout=30000)
                    self.assertEqual(p.evaluate("""async()=>{
                      const {editorState:s}=await import('/src/editor/app/state.js');
                      return s.graph.nodes.map(n=>n.type);
                    }"""),types)
                    if template=='meadow-settlement':
                        self.assertEqual(p.evaluate("""async()=>{
                          const {view}=await import('/src/viewer/state.js');
                          return view.heightmap.metadata.settlementPads.length;
                        }"""),8)
                finally:
                    context.close()

    def test_angular_slope_workshop(self):
        p = self.page
        p.click('#quick-blank')
        p.evaluate("""document.dispatchEvent(new CustomEvent('hannes:open-academy',
            {detail:{lesson:'river-and-slopes'}}))""")
        academy = p.locator('#hannes-academy')
        expect(academy.locator('button[data-template]')).to_have_count(2)
        academy.locator('[data-template="gentle-ground"]').click()
        entry = p.locator('#hannes-library-modal .library-entry').filter(has_text='Gentle Ground').first
        entry.locator('img').evaluate('(img)=>img.decode()')
        entry.get_by_role('button',name='Insert nodes',exact=True).click()
        expect(p.locator('#graph-status')).to_contain_text('Ready',timeout=20000)
        p.select_option('#terrain-material','channel-albedo')
        p.evaluate("""async()=>{
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {select}=await import('/src/editor/graph/selection.js');
          select(s.graph.nodes.find(n=>n.type==='slope-mask').id);
          window.ground=()=>s.snapshotPreview.metadata.sourceColorImage.data.filter((v,i)=>i%4===0 && v===238).length;
        }""")
        first=p.evaluate('ground()')
        self.assertGreater(first,0)
        p.select_option('#inspector-field-units','Relative')
        expect(p.locator('#inspector-field-strength')).to_be_visible()
        p.select_option('#inspector-field-units','Degrees')
        expect(p.locator('#inspector-field-maxAngle')).to_have_value('15')
        p.fill('#inspector-field-heightSpan','80')
        p.press('#inspector-field-heightSpan','Tab')
        p.wait_for_function('n=>ground()<n',arg=first,timeout=14000)
        p.click('#undo-action')
        p.wait_for_function('n=>ground()===n',arg=first,timeout=14000)

    def test_view_action_positions(self):
        p = self.page
        p.click('#quick-blank')
        expect(p.locator('.preview-dock-heading')).to_contain_text('3D View')
        tools = p.locator('#preview-panel .view-actions')
        expect(tools).to_be_visible()
        previous = None
        for width, height in [(1920,1080),(1366,768),(1280,720),(390,844)]:
            p.set_viewport_size(dict(width=width,height=height))
            p.wait_for_timeout(200)
            result = tools.evaluate("""bar=>{
              const rect=bar.getBoundingClientRect();
              const items=[...bar.querySelectorAll('.view-tool')].filter(el=>el.offsetWidth);
              return [bar.scrollWidth<=bar.clientWidth,items.map(el=>{
                const r=el.getBoundingClientRect();
                return [Math.round(r.x-rect.x),Math.round(r.y-rect.y),r.width,r.height,el.title];
              })];
            }""")
            self.assertTrue(result[0])
            self.assertEqual(len(result[1]),5)
            self.assertEqual(len(set(row[1] for row in result[1])),1)
            self.assertTrue(all(row[2:4]==[32,32] and row[4] for row in result[1]))
            if previous is not None:
                self.assertEqual(previous,result[1])
            previous = result[1]
        p.set_viewport_size(dict(width=1366,height=768))
        spin = p.locator('#terrain-spin')
        spin.focus()
        was_checked = spin.is_checked()
        p.keyboard.press('Space')
        self.assertNotEqual(was_checked,spin.is_checked())
        spin.click()
        self.assertEqual(was_checked,spin.is_checked())
        p.click('#terrain-reset')
        p.click('#terrain-expand')
        expect(p.locator('#terrain-expand')).to_have_attribute('aria-pressed','true')
        expect(tools).to_be_visible()

    def test_road_path_placement(self):
        self.check_path_placement('road-path','one more')

    def test_river_path_placement(self):
        self.check_path_placement('river-path','mouth')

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

    def test_building_pad_placement(self):
        p = self.page
        p.set_viewport_size(dict(width=1920, height=1080))
        p.click('#quick-blank')
        p.evaluate("""async () => {
            const {createNode, connect} = await import('/src/editor/graph/model.js');
            const {select} = await import('/src/editor/graph/selection.js');
            const n = createNode('noise', 10, 70);
            const a = createNode('building-pad', 260, 60);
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
              return s.graph.nodes.find(n=>n.type==='building-pad').parameters;
            }""")
        def drag(name, dx, dy, cancel=False):
            grip = p.locator('[data-grip='+name+']')
            expect(grip).to_be_visible(timeout=12000)
            box = grip.bounding_box()
            x, y = box['x']+box['width']/2, box['y']+box['height']/2
            p.mouse.move(x, y)
            p.mouse.down()
            p.mouse.move(x+dx, y+dy, steps=4)
            if cancel:
                p.keyboard.press('Escape')
            p.mouse.up()
            ready()
        ready()
        self.assertFalse(params()['placed'])
        icon = p.locator('#pad-edit .pad')
        expect(icon).to_be_visible()
        p.click('#pad-edit')
        expect(icon).to_be_visible()
        expect(p.locator('#pad-edit')).to_have_attribute('aria-pressed', 'true')
        expect(p.locator('#pad-edit')).to_have_css('background-color', 'rgb(141, 199, 163)')
        p.locator('#three canvas').click()
        ready()
        self.assertTrue(params()['placed'])
        before = params()
        drag('move', 12, 4, True)
        self.assertEqual(params(), before)
        drag('width', 14, 8)
        self.assertGreater(params()['width'], before['width'])
        drag('length', -14, 8)
        self.assertGreater(params()['length'], before['length'])
        drag('rotate', 6, 18)
        self.assertNotEqual(params()['rotation'], 0)
        previous = params()
        drag('move', 12, 3)
        final = params()
        self.assertNotEqual(previous['x'], final['x'])
        p.click('#undo-action')
        ready()
        self.assertEqual(params(), previous)
        p.click('#redo-action')
        ready()
        self.assertEqual(params(), final)
        self.assertTrue(p.evaluate("""async () => {
          const {editorState:s} = await import('/src/editor/app/state.js');
          return !!s.evaluationWorker && s.workerAvailable && Number.isFinite(s.snapshotPreview.metadata.padHeight);
        }"""))
        auto = p.evaluate("""async () => {
          const {editorState:s} = await import('/src/editor/app/state.js');
          return s.snapshotPreview.metadata.padHeight;
        }""")
        p.select_option('#inspector-field-target','Manual')
        ready()
        expect(p.locator('#inspector-field-height')).to_be_visible()
        self.assertAlmostEqual(params()['height'],auto,places=5)
        p.click('#pad-edit')
        p.keyboard.press('Escape')
        expect(p.locator('#pad-overlay')).to_have_count(0)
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
            n.type==='building-pad' && n.parameters.placed && n.parameters.target==='Manual'));
        }""",timeout=12000)

    def test_compact_layout(self):
        p = self.page
        p.set_viewport_size({'width': 1280, 'height': 720})
        p.locator('#project-settings-action').evaluate('button => button.click()')
        positions = []
        for tab in ['app', 'hannes', 'project']:
            p.click('#settings-tab-' + tab)
            positions.append(p.locator('#project-settings-modal').bounding_box())
        self.assertEqual(positions, [positions[0]] * 3)
        p.click('#project-settings-close')

        for name in ['academy', 'node-handbook']:
            p.set_viewport_size({'width': 1920, 'height': 1080})
            p.locator('#' + name + '-open').evaluate('button => button.click()')
            reader = p.locator('#hannes-' + name)
            expect(reader).to_be_visible()
            p.set_viewport_size({'width': 1280, 'height': 720})
            p.wait_for_function("""id => {
                const b = document.getElementById(id).getBoundingClientRect();
                return Math.abs(b.x - (innerWidth - b.width)/2) < 1 &&
                    Math.abs(b.y - (innerHeight - b.height)/2) < 1 && b.y >= 0;
            }""", arg='hannes-' + name)
            reader.locator('[data-close]').first.click()

        p.evaluate("""async () => {
            const {editorState: state} = await import('/src/editor/app/state.js');
            const {authoringParameters} = await import('/src/editor/project/terrain-resolution.js');
            const {openNodeExportDialog} = await import('/src/editor/export/dialogs/node-export-dialog.js');
            state.graph.nodes = ['noise', 'terrain-output-simple'].map(type =>
                ({id:type, type, parameters:authoringParameters(type)}));
            state.graph.connections = [{from:{node:'noise',output:'heightmap'},
                to:{node:'terrain-output-simple',input:'heightmap'}}];
            openNodeExportDialog('terrain-output-simple');
        }""")
        for kind in ['simple', 'project']:
            if kind == 'project':
                p.evaluate("""async () => {
                    const {editorState: state} = await import('/src/editor/app/state.js');
                    const {authoringParameters} = await import('/src/editor/project/terrain-resolution.js');
                    const {openNodeExportDialog} = await import('/src/editor/export/dialogs/node-export-dialog.js');
                    Object.assign(state.graph.nodes[1], {type:'output', parameters:authoringParameters('output')});
                    openNodeExportDialog('terrain-output-simple');
                }""")
            panel = p.locator('.hannes-export-dialog')
            body = panel.locator('.hannes-export-body')
            buttons = panel.locator('.hannes-export-buttons button')
            expect(buttons).to_have_count(2)
            expect(panel.get_by_label("Export type")).to_be_visible()
            for end in [False, True]:
                body.evaluate('(el, end) => el.scrollTop = end ? el.scrollHeight : 0', end)
                self.assertTrue(buttons.evaluate_all("""items => items.every(button => {
                    const r = button.getBoundingClientRect();
                    const panel = button.closest('.hannes-export-dialog').getBoundingClientRect();
                    return r.height > 0 && r.top >= Math.max(0, panel.top) &&
                        r.bottom <= Math.min(innerHeight, panel.bottom);
                })"""))
            panel.locator('.hannes-window-close').click()

    def test_startup(self):
        expect(self.page.locator('#node-palette-search')).to_be_visible()
        expected = self.page.evaluate("""async () => {
            const { RELEASE } = await import('/src/shared/release-info.js');
            return `v${RELEASE.version} · ${RELEASE.channel} · Build ${RELEASE.build}`;
        }""")
        expect(self.page.locator('.graph-brand')).to_contain_text(expected)
        # Keep one live status in the header, even at compact desktop sizes.
        p = self.page
        status = p.locator('#graph-status')
        expect(status).to_have_count(1)
        expect(p.locator('.graph-panel-header > #graph-status[role=status]')).to_be_visible()
        expect(p.locator('.editor-canvas-column > #graph-status')).to_have_count(0)
        # Window controls stay together on the right, with no status between them.
        expect(p.locator('.graph-panel-header > .dock-handle + #graph-status + .hannes-float-toggle + #maximize-editor')).to_have_count(1)
        for width, height in [(1600, 1000), (1280, 720)]:
            p.set_viewport_size({'width':width, 'height':height})
            result = p.evaluate("""async () => {
                const {setMessage} = await import('/src/editor/app/status-message.js');
                const status = document.getElementById('graph-status');
                const title = status.previousElementSibling;
                const expand = document.getElementById('maximize-editor');
                const floatToggle = status.nextElementSibling;
                const longError = 'Terrain evaluation failed: ' + 'details '.repeat(60);
                const states = [];
                for (const [message,error] of [
                    ['Calculating previews and main graph', false],
                    ['Preparing Godot export', false],
                    ['Exporting R16 from noise', false],
                    ['Ready · 2 nodes evaluated · 256 × 256', false],
                    [longError,true],
                    ['Connect a Heightmap to Terrain Output.',false],
                ]) {
                    setMessage(message,error);
                    states.push({
                        text:status.textContent===message && status.title===message,
                        busy:status.classList.contains('hannes-local-busy'),
                        ready:status.classList.contains('ready'),
                        error:status.classList.contains('error'),
                    });
                }
                const s=status.getBoundingClientRect();
                const t=title.getBoundingClientRect();
                const e=expand.getBoundingClientRect();
                const f=floatToggle.getBoundingClientRect();
                return {states, fits:s.width>0 && s.height>0 && t.right<=s.left+1
                    && f.width>0 && s.right<=f.left+1 && f.right<=e.left+1
                    && s.top>=0 && s.bottom<=innerHeight,
                    ellipsis:getComputedStyle(status).textOverflow==='ellipsis'};
            }""")
            self.assertTrue(result['fits'])
            self.assertTrue(result['ellipsis'])
            self.assertEqual(result['states'], [
                dict(text=True,busy=True,ready=False,error=False),
                dict(text=True,busy=True,ready=False,error=False),
                dict(text=True,busy=True,ready=False,error=False),
                dict(text=True,busy=False,ready=True,error=False),
                dict(text=True,busy=False,ready=False,error=True),
                dict(text=True,busy=False,ready=False,error=False),
            ])

    def test_asset_preview_sizes(self):
        p = self.page
        p.evaluate("""async () => {
            const {openAssetStore, prepareTexture} = await import('/src/editor/assets/asset-store.js');
            const {makeThumbnail} = await import('/src/editor/assets/asset-visual.js');
            const db = await openAssetStore();
            const blob = await (await fetch('/assets/template-thumbnails/hannes-starter-abyss.png')).blob();
            const texture = await prepareTexture(new File([blob], 'Abyss.png', {type:'image/png'}));
            texture.thumbnail = await makeThumbnail(texture.blob);
            await db.add(texture);
            const result = await db.savePbr({name:'Abyss Set', channels:{albedo:texture.id}});
            if (result.error) throw Error(result.error);
        }""")
        p.click('#toggle-node-palette')
        p.click('#hannes-library-assets')
        previews = p.locator('.asset-library-row > .asset-preview img')
        expect(previews).to_have_count(2)
        previews.evaluate_all('images => Promise.all(images.map(img => img.decode()))')
        p.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))")
        for width, height in [(1920, 1080), (1366, 768), (1280, 720)]:
            p.set_viewport_size({'width': width, 'height': height})
            sizes = previews.evaluate_all("""imgs => imgs.map(img => {
                const r = img.getBoundingClientRect();
                const frame = img.parentElement.getBoundingClientRect();
                return [r.width, r.height, r.left - frame.left, r.top - frame.top];
            })""")
            self.assertEqual(sizes, [[96, 96, 0, 0]] * 2)
        p.click('.asset-library-row > button.asset-preview')
        expect(p.locator('.asset-detail img')).to_be_visible()
        p.click('.asset-detail .hannes-window-close')
        expect(p.locator('.asset-detail')).to_have_count(0)

    def test_library(self):
        p=self.page
        p.set_viewport_size({'width':1366,'height':768})
        p.locator('#toggle-node-palette').click()
        library=p.locator('#hannes-library-modal')
        expect(library).to_be_visible()
        dialog=library.locator('.hannes-library-dialog')
        def settled_bounds():
            p.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
            return dialog.bounding_box()
        before=settled_bounds()
        p.click('#hannes-library-assets')
        expect(p.locator('#assets-library-actions')).to_be_visible()
        self.assertEqual(settled_bounds(),before)
        # Manually narrow the dialog; both tabs retain the user-chosen dimensions.
        grip=dialog.locator('.hannes-window-resize-e').bounding_box()
        p.mouse.move(grip['x']+grip['width']/2,grip['y']+grip['height']/2)
        p.mouse.down()
        p.mouse.move(grip['x']+grip['width']/2-125,grip['y']+grip['height']/2,steps=6)
        p.mouse.up()
        resized=settled_bounds()
        self.assertLess(resized['width'],before['width'])
        p.locator('.hannes-library-tabs button').filter(has_text='Templates').click()
        self.assertEqual(settled_bounds(),resized)
        p.click('#hannes-library-assets')
        self.assertEqual(settled_bounds(),resized)
        expect(p.locator('#assets-add-generate')).to_be_visible()
        p.locator('#hannes-library-close').click()
        expect(self.page.locator('#hannes-library-modal')).to_be_hidden()

    def test_learning_windows(self):
        for trigger, window in [('academy-open', 'hannes-academy'), ('node-handbook-open', 'hannes-node-handbook')]:
            self.page.locator('#' + trigger).click()
            expect(self.page.locator('#' + window)).to_be_visible()
            if window == 'hannes-academy':
                academy=self.page.locator('#'+window)
                picker=academy.locator('[data-lesson]')
                picker.click()
                menu=academy.get_by_role('listbox',name='Academy lessons')
                expect(menu).to_be_visible()
                self.assertTrue(menu.evaluate("""el=>{
                  const bounds=el.getBoundingClientRect(),root=el.closest('#hannes-academy').getBoundingClientRect();
                  return getComputedStyle(el).scrollbarWidth==='thin'&&el.scrollHeight>el.clientHeight
                    &&bounds.bottom<=root.bottom&&bounds.right<=root.right;
                }"""))
                self.page.keyboard.press('End')
                expect(menu.get_by_role('option').last).to_be_focused()
                self.page.keyboard.press('Escape')
                expect(menu).to_be_hidden()
                expect(academy).to_be_visible()
                expect(picker).to_be_focused()
                picker.press('ArrowDown')
                expect(menu).to_be_visible()
                self.page.keyboard.press('Home')
                self.page.keyboard.press('ArrowDown')
                chosen=menu.get_by_role('option').nth(1).inner_text()
                self.page.keyboard.press('Enter')
                expect(menu).to_be_hidden()
                expect(picker).to_contain_text(chosen)
                expect(academy).to_have_attribute('data-view','lesson')
                picker.click()
                academy.locator('[data-home]').click()
                expect(menu).to_be_hidden()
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
