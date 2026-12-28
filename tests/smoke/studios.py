"""Material, biome, world and composer studios."""
import json
import os

from playwright.sync_api import expect

from smoke.base import SmokeCase


class StudiosSmoke(SmokeCase):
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

    def test_play_world_studio_only_settings(self):
        p=self.page
        p.click('#quick-blank')
        module={'id':'hannes-game','version':'0.44.0','protocol':'hannes-web-play-v2','worldFormat':2,'entry':'index.html','features':['asset-anchors-v1','saved-world-v1']}
        p.route('**/game/runtime.json',lambda route:route.fulfill(json=module))
        p.evaluate("window.dispatchEvent(new Event('focus'))")
        expect(p.locator('#play-world')).to_be_visible(timeout=10000)
        expect(p.locator('#play-world-settings')).to_have_count(0)
        p.locator('#project-settings-action').evaluate('el=>el.click()')
        dialog=p.locator('#project-settings-modal')
        expect(dialog).to_be_visible()
        p.click('#settings-tab-game')
        pane=p.locator('#settings-panel-game')
        expect(pane).to_be_visible()
        expect(p.locator('#settings-panel-project #show-game-nodes')).to_have_count(0)
        expect(pane.get_by_label('Enable HANNES Game')).to_be_checked()
        pane.get_by_label('World name').fill('Browser World')
        pane.get_by_label('Terrain size (m)').fill('240')
        pane.get_by_label('Terrain height (%)').fill('150')
        pane.get_by_label('Mesh layout').select_option('16')
        texture=pane.get_by_label('Texture resolution')
        texture.select_option('auto')
        expect(texture.locator('option:checked')).to_contain_text('256 px')
        pane.get_by_label('Mesh layout').select_option('8')
        expect(texture).to_have_value('auto')
        expect(texture.locator('option:checked')).to_contain_text('512 px')
        pane.get_by_label('Mesh layout').select_option('16')
        texture.select_option('256')
        pane.get_by_label('Include horizontal water level').check()
        pane.get_by_label('Water level (0–1)').fill('0.37')
        pane.get_by_label('Generate trees').check()
        p.click('#project-settings-close')
        state=p.evaluate("""async()=>{const {getProjectSettings}=await import('/src/editor/project/project-actions.js');return getProjectSettings().gameWorld;}""")
        expect(p.locator('#amplitude')).to_have_value('1.5')
        expect(p.locator('#terrain-height-value')).to_have_text('150%')
        self.assertEqual(state,{'name':'Browser World','size':240,'chunkGrid':16,'textureResolution':256,'waterLevel':0.37,'trees':True})
        p.locator('#project-settings-action').evaluate('el=>el.click()')
        p.click('#settings-tab-game')
        expect(pane.get_by_label('World name')).to_have_value('Browser World')
        pane.get_by_label('Enable HANNES Game').uncheck()
        expect(pane.get_by_label('Terrain size (m)')).to_be_disabled()
        pane.get_by_label('Enable HANNES Game').check()
        expect(pane.get_by_label('Terrain size (m)')).to_have_value('240')
        p.click('#project-settings-close')
        p.click('#project-actions-menu summary')
        with p.expect_download() as downloaded:
            p.click('#save-project')
        path=downloaded.value.path()
        self.assertEqual(json.loads(path.read_text())['settings']['gameWorld'],state)
        self.assertEqual(json.loads(path.read_text())['settings']['terrainHeightPercent'],150)
        p.locator('#project-settings-action').evaluate('el=>el.click()')
        p.click('#settings-tab-game')
        pane.get_by_label('Terrain size (m)').fill('500')
        # A native dialog close event runs asynchronously. A new height edit
        # must win even if it happens before that queued event is dispatched.
        p.locator('#project-settings-close').evaluate("""async button=>{
            const dialog=button.closest('dialog');
            const closed=new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
            button.click();
            const amplitude=document.querySelector('#amplitude');
            amplitude.value='0.8';
            amplitude.dispatchEvent(new Event('input',{bubbles:true}));
            await closed;
        }""")
        expect(p.locator('#terrain-height-value')).to_have_text('80%')
        p.set_input_files('#project-file',str(path))
        p.get_by_role('dialog',name='Replace project').get_by_role('button',name='Replace',exact=True).click()
        p.wait_for_function("""async()=>{const {getProjectSettings}=await import('/src/editor/project/project-actions.js');return getProjectSettings().gameWorld.size===240;}""")

        expect(p.locator('#amplitude')).to_have_value('1.5')
        expect(p.locator('#terrain-height-value')).to_have_text('150%')
