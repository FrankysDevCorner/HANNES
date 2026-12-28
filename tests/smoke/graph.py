"""Graph, properties, groups, evaluation, projects and recovery."""
import json
import os

from playwright.sync_api import expect

from smoke.base import SmokeCase


class GraphSmoke(SmokeCase):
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

    def test_project_changes_undo_and_roll_back(self):
        p = self.page
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s,history}=await import('/src/editor/app/state.js');
          const {changeProject}=await import('/src/editor/project/change-project.js');
          const noise=createNode('noise',10,60),bioId=createNode('biome-designer',300,60),out=createNode('output',600,60);
          connect(noise,'heightmap',bioId,'heightmap');
          window.bio=()=>s.graph.nodes.find(n=>n.id===bioId);
          const {biomeConfig}=await import('/src/engine/nodes/masks/biome-designer/implementation.js');
          window.bio_count=()=>biomeConfig(bio().parameters).length;
          window.last=()=>connect(bio().id,'biome'+bio_count(),out,'heightmap');
          window.wires=()=>s.graph.connections.length;
          window.undos=()=>history.undoCount;
          window.change=changeProject;
          select(bioId);
        }""")
        cards=p.locator('.biome-property-controls .material-layer-property')
        start=p.evaluate('bio_count()')
        expect(cards).to_have_count(start)
        p.evaluate("last()")
        undos,wires=p.evaluate('[undos(),wires()]')
        # Removing the last biome also removes its wire, in one undo step.
        cards.last.locator('.material-layer-remove').click()
        expect(cards).to_have_count(start-1)
        self.assertEqual(p.evaluate('[undos(),wires()]'),[undos+1,wires-1])
        p.click('#undo-action')
        expect(cards).to_have_count(start)
        self.assertEqual(p.evaluate('wires()'),wires)
        # A failing change leaves the project, the undo stack and the node alone.
        state=p.evaluate("""()=>{
          const node=bio(),before=JSON.stringify(node),steps=undos();
          const ok=change(()=>{node.parameters.softness=.9;node.title='Broken';throw Error('Not allowed')});
          return [ok,JSON.stringify(node)===before,node===bio(),undos()===steps,
            document.querySelector('#graph-status').textContent];
        }""")
        self.assertEqual(state,[False,True,True,True,'Change rejected: Not allowed'])

    def test_middle_biome_connections(self):
        p=self.page
        p.click('#quick-blank')
        p.evaluate("""async()=>{
          const {createNode,connect}=await import('/src/editor/graph/model.js');
          const {select}=await import('/src/editor/graph/selection.js');
          const {editorState:s}=await import('/src/editor/app/state.js');
          const {biomeConfig}=await import('/src/engine/nodes/masks/biome-designer/implementation.js');
          const base=createNode('noise',15,30), b=createNode('biome-designer',340,150);
          const get=()=>s.graph.nodes.find(n=>n.id===b);
          const names=['Grass','Desert','Snow'];
          const defs=biomeConfig(get().parameters);
          get().parameters.biomes=names.map((name,i)=>({...defs[i%defs.length],name,distribution:{mode:'mask'}}));
          const links={};
          connect(base,'heightmap',b,'heightmap');
          for(let i=1;i<=3;i++){
            const n=createNode('noise',10,i*200), dst=createNode('output',650,i*200);
            links[n]=names[i-1]+' mask';links[dst]=names[i-1]+' out';
            if(!connect(n,'heightmap',b,'mask'+i)|| !connect(b,'biome'+i,dst,'heightmap'))throw Error("connect");
          }
          window.report=()=>({names:biomeConfig(get().parameters).map(d=>d.name),inputs:s.graph.connections.filter(c=>c.to.node===b && links[c.from.node]).map(c=>[links[c.from.node],c.to.input]),outputs:s.graph.connections.filter(c=>c.from.node===b).map(c=>[c.from.output,links[c.to.node]])});
          select(b);
        }""")
        before=p.evaluate('report()')
        wanted={'names':['Grass','Snow'],'inputs':[['Grass mask','mask1'],['Snow mask','mask2']],
                'outputs':[['biome1','Grass out'],['biome2','Snow out']]}
        cards=p.locator('.biome-property-controls .material-layer-property')
        cards.nth(1).locator('.material-layer-remove').click()
        self.assertEqual(p.evaluate('report()'),wanted)
        p.click('#undo-action')
        self.assertEqual(p.evaluate('report()'),before)
        p.get_by_role('button',name='Open Biome Studio').click()
        dialog=p.get_by_role('dialog',name='Biome Studio')
        dialog.locator('.biome-choice-list button').nth(1).click()
        dialog.get_by_role('button',name='Remove biome',exact=True).click()
        expect(dialog.locator('.biome-choice-list strong')).to_have_text(['Grass','Snow'])
        self.assertEqual(p.evaluate('report()'),before)
        dialog.get_by_role('button',name='Apply',exact=True).click()
        self.assertEqual(p.evaluate('report()'),wanted)
        p.click('#undo-action')
        self.assertEqual(p.evaluate('report()'),before)
        p.click('#redo-action')
        self.assertEqual(p.evaluate('report()'),wanted)
        p.click('#project-actions-menu summary')
        with p.expect_download() as save:
            p.click('#save-project')
        p.click('#undo-action')
        p.set_input_files('#project-file',str(save.value.path()))
        p.get_by_role('dialog',name='Replace project').get_by_role('button',name='Replace',exact=True).click()
        p.wait_for_function('()=>report().names.length===2')
        self.assertEqual(p.evaluate('report()'),wanted)
