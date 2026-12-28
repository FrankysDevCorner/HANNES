"""Exports, Game Design and the optional HANNES Game connection."""
import json
from zipfile import ZipFile

from playwright.sync_api import expect

from smoke.base import SmokeCase


class GameSmoke(SmokeCase):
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
        self.assertEqual(choice.locator('option').evaluate_all("items=>items.map(i=>i.value)"), ['maps','godot','world','outputs'])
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

    def test_hannes_game_world_export(self):
        p = self.page
        p.click('#quick-blank')
        output = p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {editorState}=await import('/src/editor/app/state.js');
          const source=createNode('math-expression',10,60);
          const pad=createNode('building-pad',300,60);
          const output=createNode('output',600,60);
          Object.assign(editorState.graph.nodes.find(n=>n.id===source).parameters,{resolution:128,expression:'0.4'});
          Object.assign(editorState.graph.nodes.find(n=>n.id===pad).parameters,{placed:true,x:0.25,y:0.25,width:10,length:8});
          connect(source,'heightmap',pad,'heightmap');
          connect(pad,'heightmap',output,'heightmap');
          return output;
        }""")
        dialog = self._open_node_export(output)
        dialog.get_by_label('Export type').select_option('world')
        expect(dialog.get_by_label('Mesh layout')).to_have_value('8')
        expect(dialog.get_by_label('Generate trees')).not_to_be_checked()
        dialog.get_by_label('World name').fill('Browser World')
        expect(dialog.get_by_label('Water level (0–1)')).to_be_disabled()
        dialog.get_by_label('Include horizontal water level').check()
        dialog.get_by_label('Water level (0–1)').fill('0.5')
        # At 10 m the pad is only 1 m wide. Since R17 it is omitted with a
        # warning instead of failing the whole export.
        dialog.get_by_label('Terrain size (m)').fill('10')
        with p.expect_download(timeout=60000) as downloaded:
            dialog.get_by_role('button',name='Export',exact=True).click()
            expect(dialog).to_have_count(0)
        with ZipFile(downloaded.value.path()) as archive:
            self.assertEqual(json.loads(archive.read('world.json'))['buildings'],[])
        expect(p.locator('#graph-status')).to_contain_text('World exported: 0 buildings')
        dialog = self._open_node_export(output)
        dialog.get_by_label('Export type').select_option('world')
        dialog.get_by_label('World name').fill('Browser World')
        dialog.get_by_label('Include horizontal water level').check()
        dialog.get_by_label('Water level (0–1)').fill('0.5')
        dialog.get_by_label('Terrain size (m)').fill('100')
        dialog.get_by_label('Generate trees').check()
        with p.expect_download(timeout=60000) as downloaded:
            dialog.get_by_role('button',name='Export',exact=True).click()
            expect(dialog).to_have_count(0)
        self.assertEqual(downloaded.value.suggested_filename,'Browser World.world.zip')
        with ZipFile(downloaded.value.path()) as archive:
            manifest = json.loads(archive.read('world.json'))
            self.assertEqual(manifest['buildings'][0]['center'],[0.25,0.25])
            self.assertEqual(manifest['buildings'][0]['width'],10)
            self.assertEqual(manifest['water_level'],0)
            self.assertEqual(manifest['vegetation'],{'seed':2026,'roads':[]})
            glb = archive.read('terrain.glb')
            self.assertEqual(len(json.loads(glb[20:20+int.from_bytes(glb[12:16],'little')])['meshes']),64)
        expect(dialog).to_have_count(0)
        expect(p.locator('#graph-status')).to_contain_text('World exported: 1 buildings')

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
        for key, modes in [('source',['outputs']), ('simple',['simple','godot','world','outputs']),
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

    def test_game_node_visibility_preference(self):
        p=self.page
        p.click('#quick-blank')
        search=p.locator('#node-palette-search')
        results=p.locator('.node-search-results .node-palette-item')
        module={'id':'hannes-game','version':'0.15.0','protocol':'hannes-web-play-v2','worldFormat':2,'entry':'index.html','features':['asset-anchors-v1']}
        p.route('**/game/runtime.json',lambda route:route.fulfill(status=404,body='Not installed'))
        p.evaluate("window.dispatchEvent(new Event('focus'))")
        expect(p.locator('#play-world')).to_be_hidden()
        search.fill('Water Body')
        expect(results.filter(has_text='Water Body')).to_have_count(0)
        p.unroute('**/game/runtime.json')
        p.route('**/game/runtime.json',lambda route:route.fulfill(json=module))
        p.evaluate("window.dispatchEvent(new Event('focus'))")
        expect(p.locator('#play-world')).to_be_visible(timeout=10000)
        for label in ('Water Body','Vegetation','Player Spawn','Asset Anchors'):
            search.fill(label)
            match=results.filter(has_text=label)
            expect(match).to_have_count(1)
            match.locator('button').first.click()
        p.evaluate("""async()=>{
          const {editorState:s}=await import('/src/editor/app/state.js');
          window.gameNodesGraph=()=>JSON.stringify(s.graph);
        }""")
        before=p.evaluate('gameNodesGraph()')
        def settings():
            p.click('#project-actions-menu summary')
            p.click('#project-settings-action')
            p.click('#settings-tab-game')
            return p.get_by_label('Enable HANNES Game')
        toggle=settings()
        expect(toggle).to_be_checked()
        expect(toggle).to_be_enabled()
        toggle.uncheck()
        p.click('#project-settings-close')
        expect(p.locator('#play-world')).to_be_hidden()
        self.assertEqual(p.evaluate('gameNodesGraph()'),before)
        search.fill('Water Body')
        expect(results.filter(has_text='Water Body')).to_have_count(0)
        search.fill('Building Pad')
        expect(results.filter(has_text='Building Pad')).to_have_count(1)
        toggle=settings()
        expect(toggle).not_to_be_checked()
        toggle.check()
        p.click('#project-settings-close')
        search.fill('Vegetation')
        expect(results.filter(has_text='Vegetation')).to_have_count(1)
        self.assertEqual(p.evaluate('gameNodesGraph()'),before)
