"""Library, templates, terrain wizard and quick start."""
import os
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import expect

from smoke.base import ROOT, SmokeCase


class LibrarySmoke(SmokeCase):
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

    def test_insert_node(self):
        nodes = self.page.locator('#nodes-layer > .graph-node')
        count = nodes.count()
        self.page.locator('#node-palette-search').fill('Noise')
        button = self.page.locator('.node-palette-item > button:first-child').filter(has_text='Noise').first
        button.click()
        expect(nodes).to_have_count(count + 1)
