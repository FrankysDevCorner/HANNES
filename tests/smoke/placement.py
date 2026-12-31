"""Tools and placement in the 3D View."""
import json
from zipfile import ZipFile

from playwright.sync_api import expect

from smoke.base import STUDIO_TOOLS, SmokeCase


class PlacementSmoke(SmokeCase):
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
        expect(bar.locator(STUDIO_TOOLS)).to_have_count(16)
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
        expect(bar.locator(STUDIO_TOOLS)).to_have_count(10)
        p.evaluate('goInside()')
        expect(p.locator('#pad-edit')).to_be_enabled()
        expect(bar.locator(STUDIO_TOOLS)).to_have_count(10)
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
                expect(p.locator(STUDIO_TOOLS)).to_have_count(6)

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

    def test_water_body_placement_and_selection(self):
        p = self.page
        p.set_viewport_size(dict(width=1920,height=1080))
        p.click('#quick-blank')
        ids=p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {view}=await import('/src/viewer/state.js');
          const source=createNode('math-expression',10,60),lake=createNode('water-body',310,60),out=createNode('output',610,60);
          const d1='max(abs(x-.25),abs(y-.5))',d2='max(abs(x-.75),abs(y-.5))';
          Object.assign(s.graph.nodes.find(n=>n.id===source).parameters,{resolution:128,expression:`0.1+.2*x+.45*(smoothstep(.10,.12,${d1})-smoothstep(.16,.18,${d1}))+.55*(smoothstep(.10,.12,${d2})-smoothstep(.16,.18,${d2}))`});
          Object.assign(s.graph.nodes.find(n=>n.id===lake).parameters,{mode:'Automatic (selected)'});
          connect(source,'heightmap',lake,'heightmap');
          connect(lake,'heightmap',out,'heightmap');
          select(lake);
          window.waterReady=()=>s.padSample?.node?.id===lake&&view.heightmap?.metadata?.waterCandidates?.length===2;
          window.waterSelected=()=>view.heightmap?.metadata?.waterBodies?.length??0;
          return {lake,out};
        }""")
        expect(p.locator('#pad-edit')).to_be_enabled()
        expect(p.locator('#water-edit, #water-top-view')).to_have_count(0)
        p.click('#pad-edit')
        expect(p.locator('#pad-edit')).to_have_attribute('aria-pressed','true')
        p.wait_for_function('()=>waterReady()',timeout=20000)
        expect(p.locator('#water-status')).to_contain_text('0 / 2 water bodies selected')
        expect(p.locator('#water-candidates input[type=checkbox]')).to_have_count(2)
        p.locator('#water-candidates input[type=checkbox]').first.check()
        p.wait_for_function('()=>waterReady()&&waterSelected()===1',timeout=20000)
        expect(p.locator('#water-status')).to_contain_text('1 / 2 water bodies selected')
        p.click('#water-clear')
        p.wait_for_function('()=>waterReady()&&waterSelected()===0',timeout=20000)
        expect(p.locator('#pad-hint')).to_contain_text('0 / 2 water bodies selected')
        marker=p.locator('#pad-overlay [data-water-marker="0"]')
        expect(marker).to_be_visible(timeout=12000)
        def click_marker():
            # The overlay is redrawn after each result; read one attached marker.
            x,y=p.wait_for_function('''()=>{
              const r=document.querySelector('#pad-overlay [data-water-marker="0"]')?.getBoundingClientRect();
              return r?.width ? [r.x+r.width/2,r.y+r.height/2] : null;
            }''',timeout=20000).json_value()
            p.mouse.click(x,y)
        click_marker()
        p.wait_for_function('()=>waterReady()&&waterSelected()===1',timeout=20000)
        expect(p.locator('#pad-hint')).to_contain_text('1 / 2 water bodies selected')
        click_marker()
        p.wait_for_function('()=>waterReady()&&waterSelected()===0',timeout=20000)
        click_marker()
        p.wait_for_function('()=>waterReady()&&waterSelected()===1',timeout=20000)
        p.click('#road-remove')
        p.wait_for_function('()=>waterReady()&&waterSelected()===0',timeout=20000)
        click_marker()
        p.wait_for_function('()=>waterReady()&&waterSelected()===1',timeout=20000)
        p.click('#water-clear')
        p.wait_for_function('()=>waterReady()&&waterSelected()===0',timeout=20000)
        click_marker()
        p.wait_for_function('()=>waterReady()&&waterSelected()===1',timeout=20000)
        p.click('#pad-edit')
        dialog=self._open_node_export(ids['out'])
        dialog.get_by_label('Export type').select_option('world')
        with p.expect_download(timeout=60000) as downloaded:
            dialog.get_by_role('button',name='Export',exact=True).click()
        with ZipFile(downloaded.value.path()) as archive:
            manifest=json.loads(archive.read('world.json'))
            self.assertEqual(len(manifest['water_bodies']),1)
        expect(dialog).to_have_count(0)
        # The node menu selected the output. Return to the Water Body.
        p.evaluate("async id=>(await import('/src/editor/graph/selection.js')).select(id)",ids['lake'])
        # Switch via the actual inspector, then draw from scratch with mouse
        # input. The R5 test seeded the polygon and could miss broken placement.
        p.locator('#inspector-field-mode').select_option('Manual region')
        p.evaluate("""async id=>{
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {view}=await import('/src/viewer/state.js');
          const {projectedTerrainBoundary}=await import('/src/viewer/path-edge-snap.js');
          const n=s.graph.nodes.find(n=>n.id===id);
          window.regionPoints=()=>n.parameters.points;
          window.regionReady=()=>s.padSample?.node===n && !!view.mesh
            && view.heightmap?.metadata?.waterDiagnostics?.mode==='Manual region';
          window.regionClick=(x,y)=>{
            const rect=view.renderer.domElement.getBoundingClientRect();
            const projection=projectedTerrainBoundary(view.mesh,view.camera,rect);
            const q=projection.project({x,y});
            return [rect.left+q.x,rect.top+q.y];
          };
          window.regionCamera=()=>{
            view.camera.position.set(0,15,.01);
            view.camera.fov=10;
            view.camera.updateProjectionMatrix();
            view.camera.lookAt(0,0,0);
            view.camera.updateMatrixWorld(true);
            view.mesh.updateMatrixWorld(true);
          };
          // Model the worker's temporary loss of padSample without mutating
          // authored points or changing the visible terrain.
          window.regionPending=()=>{s.padSample=null;};
        }""",ids['lake'])
        expect(p.locator('#water-edit, #water-top-view')).to_have_count(0)
        expect(p.locator('#pad-edit')).to_have_attribute('aria-pressed','false')
        p.click('#pad-edit')
        expect(p.locator('#pad-edit')).to_have_attribute('aria-pressed','true')
        p.wait_for_function('()=>regionReady()',timeout=20000)
        p.click('#terrain-top-view')
        self.assertTrue(p.evaluate("async()=> (await import('/src/viewer/state.js')).orbit.elevation>1.56"))
        p.evaluate('()=>regionCamera()')
        expect(p.locator('#water-region-guide')).to_contain_text('point 1 of 3')
        for index,(x,y) in enumerate(((.04,.27),(.46,.27),(.46,.73),(.04,.73)),1):
            p.mouse.click(*p.evaluate('([x,y])=>regionClick(x,y)',[x,y]))
            p.wait_for_function('n=>regionPoints().length===n',arg=index,timeout=20000)
            self.assertAlmostEqual(p.evaluate('()=>regionPoints().at(-1).x'),x,delta=.015)
            self.assertAlmostEqual(p.evaluate('()=>regionPoints().at(-1).y'),y,delta=.015)
        p.wait_for_function('()=>regionReady()&&waterSelected()===1',timeout=20000)
        expect(p.locator('#pad-overlay [data-grip="point"]')).to_have_count(4)
        expect(p.locator('#water-status')).to_contain_text('1 / 2 water bodies selected')
        grip=p.locator('#pad-overlay [data-grip="point"][data-index="0"]')
        box=grip.bounding_box()
        # Even with no sample, the existing visible manual surface is valid.
        p.evaluate('()=>regionPending()')
        p.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
        p.mouse.down()
        p.mouse.move(*p.evaluate('()=>regionClick(.07,.39)'),steps=5)
        p.evaluate("()=>document.dispatchEvent(new Event('hannes:evaluation-started'))")
        p.mouse.up()
        p.wait_for_function('()=>Math.abs(regionPoints()[0].x-.07)<.015',timeout=20000)
        p.wait_for_function('()=>regionReady()&&waterSelected()===1',timeout=20000)
        box=grip.bounding_box()
        p.mouse.click(box['x']+box['width']/2,box['y']+box['height']/2,button='right')
        p.wait_for_function('()=>regionPoints().length===3',timeout=20000)
        p.click('#water-clear')
        p.wait_for_function('()=>regionPoints().length===0 && waterSelected()===0',timeout=20000)
        p.click('#pad-edit')
        expect(p.locator('#pad-edit')).to_have_attribute('aria-pressed','false')
        expect(p.locator('#pad-overlay')).to_have_count(0)

    def test_water_preview_persists_after_edit_and_visibility_toggle(self):
        p=self.page
        p.set_viewport_size(dict(width=1920,height=1080))
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {evaluate}=await import('/src/editor/evaluation/evaluate.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {view}=await import('/src/viewer/state.js');
          const base=createNode('math-expression',10,60),river=createNode('river-path',210,60),lake=createNode('water-body',410,60),out=createNode('output',610,60);
          const d1='max(abs(x-.25),abs(y-.5))',d2='max(abs(x-.75),abs(y-.5))';
          const params=id=>s.graph.nodes.find(n=>n.id===id).parameters;
          Object.assign(params(base),{resolution:128,expression:`0.1+.2*x+.45*(smoothstep(.10,.12,${d1})-smoothstep(.16,.18,${d1}))+.55*(smoothstep(.10,.12,${d2})-smoothstep(.16,.18,${d2}))`});
          Object.assign(params(river),{points:[{x:.5,y:0},{x:.5,y:1}],width:3,shoulder:4,depth:.035,fall:.025});
          connect(base,'heightmap',river,'heightmap');connect(river,'heightmap',lake,'heightmap');connect(lake,'heightmap',out,'heightmap');
          window.previewWater=()=>view.mesh?.userData.waterPreview;
          window.previewWaterCount=()=>previewWater()?.children.length??0;
          window.previewLakeHeight=()=>previewWater()?.children.find(n=>n.name.startsWith('Lake'))?.geometry.attributes.position.getY(0);
          window.previewWaterLocal=()=>s.padSample?.node?.id===lake;
          window.previewWaterDry=()=>{s.graph.nodes.find(n=>n.id===lake).bypassed=true;s.graph.nodes.find(n=>n.id===river).bypassed=true;evaluate();};
          select(lake);evaluate();
        }""")
        p.wait_for_function('()=>previewWaterCount()===3',timeout=30000)
        control=p.locator('#terrain-water')
        expect(control).to_be_checked()
        expect(control).to_be_enabled()
        p.click('#pad-edit')
        expect(p.locator('#pad-overlay')).to_have_count(1)
        p.wait_for_function('()=>previewWaterLocal()&&previewWaterCount()===3',timeout=20000)
        p.click('#pad-edit')
        expect(p.locator('#pad-overlay')).to_have_count(0)
        p.wait_for_function('()=>previewWaterCount()===3 && previewWater().visible',timeout=20000)
        p.evaluate('()=>{window.originalWater=previewWater()}')
        control.click()
        self.assertTrue(p.evaluate('()=>previewWater()===originalWater&&!previewWater().visible'))
        control.click()
        self.assertTrue(p.evaluate('()=>previewWater()===originalWater&&previewWater().visible'))
        p.evaluate("""()=>{window.oldWaterY=previewLakeHeight();const c=document.getElementById('amplitude');c.value=2;c.dispatchEvent(new Event('input',{bubbles:true}));}""")
        p.wait_for_function('()=>previewWaterCount()===3 && Math.abs(previewLakeHeight()-oldWaterY*2)<1e-5')
        p.evaluate('()=>previewWaterDry()')
        p.wait_for_function('()=>previewWaterCount()===0',timeout=20000)
        expect(control).to_be_disabled()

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
        for i,(dx,dy) in enumerate([(-50,0),(0,30),(50,0)]):  # stay inside the terrain silhouette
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

    def test_vegetation_surface(self):
        p = self.page
        canvas = self.field_scene("vegetation")
        expect(p.locator('#vegetation-paint, #vegetation-erase, #vegetation-top-view, #vegetation-finish')).to_have_count(0)
        p.click('#view-brush label')
        expect(p.locator('#terrain-sculpt-enable')).to_be_checked()
        self.assertEqual(p.input_value('#terrain-sculpt-mode'),'paint')
        p.wait_for_function("()=>ready() && !!tint()")
        p.click('#terrain-top-view')
        box=canvas.bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        p.mouse.move(x-35,y)
        p.mouse.down()
        p.mouse.move(x+35,y,steps=6)
        p.mouse.up()
        p.wait_for_function("()=>ready() && target().parameters.strokes?.length>1 && tint()?.material.uniforms.field.value.image.data.some(v=>v>0)")
        p.locator('#terrain-sculpt-mode').select_option('erase')
        self.assertEqual(p.input_value('#terrain-sculpt-mode'),'erase')
        canvas.click()
        p.wait_for_function("()=>ready() && target().parameters.strokes?.at(-1)?.mode==='erase'")
        p.click('#view-brush label')
        expect(p.locator('#terrain-sculpt-enable')).not_to_be_checked()
        p.wait_for_function("()=>!!normal()")
        p.click('#vegetation-reset')
        p.wait_for_function("()=>!target().parameters.strokes?.length")

    def test_field_surface(self):
        p = self.page
        canvas = self.field_scene("field-painter","height",False)
        p.click('#view-brush label')
        p.wait_for_function("()=>ready() && !tint()")
        canvas.click()
        p.wait_for_function("()=>ready() && target().parameters.strokes?.[0]?.mode==='raise'")
        p.click('#view-brush label')
        p.wait_for_function("()=>!!normal()")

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
                return [Math.round(r.x-rect.x),Math.round(r.y-rect.y),r.width,r.height,el.title,el.id];
              })];
            }""")
            self.assertTrue(result[0])
            self.assertEqual(len(result[1]),6)
            play=p.locator("#play-world")
            if play.is_visible():
                expect(play.locator("span")).to_be_visible()
                self.assertTrue(play.evaluate("""el=>{
                  const box=el.getBoundingClientRect(), heading=el.parentElement;
                  const row=heading.getBoundingClientRect();
                  return el.scrollWidth<=el.clientWidth && box.left>=row.left && box.right<=row.right+1 &&
                    [...heading.children].every(c=>c===el || !c.offsetWidth ||
                      c.getBoundingClientRect().right<=box.left || c.getBoundingClientRect().left>=box.right);
                }"""))
            self.assertEqual(len(set(row[1] for row in result[1])),1)
            for row in result[1]:
                self.assertEqual(row[3],32)
                self.assertTrue(row[4])
                self.assertEqual(row[2],32)
            gap=4 if tools.evaluate('bar=>bar.clientWidth-4>=212') else 0
            normalized=[(x-i*gap,y,title,key) for i,(x,y,w,h,title,key) in enumerate(result[1])]
            if previous is not None:
                self.assertEqual(previous,normalized)
            previous = normalized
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

    def test_path_edge_snapping(self):
        p = self.page
        p.set_viewport_size(dict(width=1920, height=1080))
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {view}=await import('/src/viewer/state.js');
          const {projectedTerrainBoundary}=await import('/src/viewer/path-edge-snap.js');
          const base=createNode('math-expression',10,60);
          const road=createNode('road-path',310,60),river=createNode('river-path',310,260);
          const out=createNode('output',610,60);
          Object.assign(s.graph.nodes.find(n=>n.id===base).parameters,{resolution:128,expression:'0.3'});
          connect(base,'heightmap',road,'heightmap');
          connect(base,'heightmap',river,'heightmap');
          connect(road,'heightmap',out,'heightmap');
          const nodes={road,river};
          window.selectPath=kind=>select(nodes[kind]);
          window.pathReady=kind=>s.padSample?.node?.id===nodes[kind]&&!!view.mesh;
          window.pathPoints=kind=>s.graph.nodes.find(n=>n.id===nodes[kind]).parameters.points;
          window.pathClick=(a,b=null)=>{
            const rect=view.renderer.domElement.getBoundingClientRect();
            const projection=projectedTerrainBoundary(view.mesh,view.camera,rect);
            const first=projection.project(a),last=b?projection.project(b):first;
            return [rect.left+last.x+(b ? .2 : 0)*(last.x-first.x),
                rect.top+last.y+(b ? .2 : 0)*(last.y-first.y)];
          };
          window.pathCamera=()=>{
            view.camera.position.set(.4,5,1.3);
            view.camera.lookAt(0,0,0);
            view.camera.updateMatrixWorld(true);
          };
        }""")
        for kind in ('road','river'):
            p.evaluate('kind=>selectPath(kind)',kind)
            expect(p.locator('#pad-edit')).to_be_enabled()
            p.click('#pad-edit')
            p.wait_for_function('kind=>pathReady(kind)',arg=kind,timeout=20000)
            p.evaluate('()=>pathCamera()')
            p.mouse.click(*p.evaluate('()=>pathClick({x:.5,y:.5})'))
            p.wait_for_function('kind=>pathReady(kind)&&pathPoints(kind).length===1',arg=kind,timeout=20000)
            expect(p.locator('#graph-status')).to_contain_text('Ready',timeout=20000)
            p.mouse.click(*p.evaluate('()=>pathClick({x:.5,y:.5},{x:1,y:.5})'))
            p.wait_for_function('kind=>pathReady(kind)&&pathPoints(kind).length===2',arg=kind,timeout=20000)
            expect(p.locator('#graph-status')).to_contain_text('Ready',timeout=20000)
            self.assertEqual(p.evaluate('kind=>pathPoints(kind)[1].x',kind),1)
            self.assertAlmostEqual(p.evaluate('kind=>pathPoints(kind)[1].y',kind),.5,delta=.005)
            el=p.locator('#pad-overlay [data-grip="point"][data-index="1"]')
            expect(el).to_be_visible(timeout=12000)
            box=el.bounding_box()
            p.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
            p.mouse.down()
            p.mouse.move(*p.evaluate('()=>pathClick({x:.5,y:.5},{x:1,y:.75})'),steps=5)
            p.mouse.up()
            p.wait_for_function('kind=>Math.abs(pathPoints(kind)[1].y-.75)<.01',arg=kind,timeout=20000)
            self.assertEqual(p.evaluate('kind=>pathPoints(kind)[1].x',kind),1)
            p.click('#pad-edit')
            expect(p.locator('#pad-edit')).to_have_attribute('aria-pressed','false')

    def test_player_spawn_placement(self):
        p=self.page
        p.set_viewport_size(dict(width=1920,height=1080))
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const n=createNode('math-expression',10,40);
          Object.assign(s.graph.nodes.find(x=>x.id===n).parameters,{expression:'0.4',resolution:128});
          const a=createNode('player-spawn',260,40);
          const o=createNode('output',540,40);
          connect(n,'heightmap',a,'heightmap');connect(a,'heightmap',o,'heightmap');
          select(a);
          window.spawnParams=()=>s.graph.nodes.find(x=>x.id===a).parameters;
          window.spawnReady=()=>!!s.padEdit&&s.padSample?.node===s.padEdit;
        }""")
        def ready():
            expect(p.locator('#graph-status')).to_contain_text('Ready',timeout=20000)
        ready()
        self.assertFalse(p.evaluate('spawnParams().placed'))
        expect(p.locator('#pad-edit .spawn')).to_be_visible()
        p.click('#terrain-top-view')
        p.click('#pad-edit')
        expect(p.locator('#pad-edit')).to_have_attribute('aria-pressed','true')
        p.wait_for_function('()=>spawnReady()',timeout=20000)
        canvas=p.locator('#three canvas')
        canvas.click()
        ready()
        p.wait_for_function('()=>spawnParams().placed')
        expect(p.locator('[data-grip=move]')).to_be_visible()
        arrow=p.locator('[data-grip=spawn-direction]')
        expect(arrow).to_be_visible()
        origin=p.locator('[data-grip=move]').bounding_box()
        tip=arrow.bounding_box()
        p.mouse.move(tip['x']+tip['width']/2,tip['y']+tip['height']/2)
        p.mouse.down()
        p.mouse.move(origin['x']+origin['width']/2-35,origin['y']+origin['height']/2,steps=6)
        p.mouse.up()
        ready()
        self.assertNotEqual(p.evaluate('spawnParams().yaw'),0)
        before=p.evaluate('spawnParams()')
        grip=p.locator('[data-grip=move]').bounding_box()
        p.mouse.move(grip['x']+grip['width']/2,grip['y']+grip['height']/2)
        p.mouse.down()
        p.mouse.move(grip['x']+grip['width']/2+18,grip['y']+grip['height']/2+10,steps=4)
        p.mouse.up()
        ready()
        self.assertNotEqual(p.evaluate('spawnParams().x'),before['x'])
        p.click('#undo-action')
        ready()
        self.assertEqual(p.evaluate('spawnParams()'),before)
        p.click('#redo-action')
        ready()
        if p.locator('#pad-edit').get_attribute('aria-pressed')=='true':
            p.click('#pad-edit')
        expect(p.locator('#pad-overlay')).to_have_count(0)
        p.uncheck('#inspector-field-placed')
        ready()
        self.assertFalse(p.evaluate('spawnParams().placed'))

    def test_asset_placement(self):
        p=self.page
        p.set_viewport_size(dict(width=1920,height=1080))
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const n=createNode('math-expression',10,40);
          Object.assign(s.graph.nodes.find(x=>x.id===n).parameters,{expression:'0.4',resolution:128});
          const a=createNode('asset-placement',260,40);
          const o=createNode('output',540,40);
          connect(n,'heightmap',a,'heightmap');connect(a,'heightmap',o,'heightmap');
          select(a);
          window.assetParams=()=>s.graph.nodes.find(x=>x.id===a).parameters;
          window.assetReady=()=>!!s.padEdit&&s.padSample?.node===s.padEdit;
        }""")
        def ready():
            expect(p.locator('#graph-status')).to_contain_text('Ready',timeout=20000)
        ready()
        expect(p.locator('#pad-edit .asset')).to_be_visible()
        p.click('#terrain-top-view')
        p.click('#pad-edit')
        p.wait_for_function('()=>assetReady()',timeout=20000)
        canvas=p.locator('#three canvas')
        canvas.click()
        ready()
        self.assertEqual(p.evaluate('assetParams().points.length'),1)
        expect(p.locator('#inspector-field-asset')).to_have_count(0)
        expect(p.locator('#asset-kind')).to_have_count(0)
        rect=canvas.bounding_box()
        canvas.click(position={'x':rect['width']/2+60,'y':rect['height']/2+30})
        ready()
        self.assertEqual(p.evaluate('assetParams().points.map(p=>Object.hasOwn(p,"asset"))'),[False,False])
        p.locator('#asset-scale').fill('1.5')
        p.locator('#asset-scale').press('Tab')
        ready()
        self.assertEqual(p.evaluate('assetParams().points[1].scale'),1.5)
        p.locator('#asset-yaw').fill('45')
        p.locator('#asset-yaw').press('Tab')
        ready()
        self.assertEqual(p.evaluate('assetParams().points[1].yaw'),45)
        grip=p.locator('[data-grip=point][data-index="1"]').bounding_box()
        x,y=grip['x']+grip['width']/2,grip['y']+grip['height']/2
        before=p.evaluate('assetParams().points[1]')
        p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+18,y+12,steps=4);p.mouse.up()
        ready()
        self.assertNotEqual(p.evaluate('assetParams().points[1].x'),before['x'])
        grip=p.locator('[data-grip=point][data-index="1"]').bounding_box()
        p.mouse.click(grip['x']+grip['width']/2,grip['y']+grip['height']/2,button='right')
        ready()
        self.assertEqual(p.evaluate('assetParams().points.length'),1)
        p.click('#undo-action')
        ready()
        self.assertEqual(p.evaluate('assetParams().points.length'),2)
        if p.locator('#pad-edit').get_attribute('aria-pressed')=='true':
            p.click('#pad-edit')
        expect(p.locator('#pad-overlay')).to_have_count(0)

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
