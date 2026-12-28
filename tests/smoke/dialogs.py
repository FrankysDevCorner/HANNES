"""Dialogs, windows, focus and shared control styling."""
import json

from playwright.sync_api import expect

from smoke.base import ROOT, SmokeCase


class DialogsSmoke(SmokeCase):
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
        expect(p.locator('#import-portable-project')).to_have_count(0)
        expect(p.locator('#export-portable-project')).to_have_count(0)
        expect(p.locator('#load-project')).to_have_text('Open Project')
        expect(p.locator('#save-project')).to_have_text('Save Project')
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

    def test_compact_layout(self):
        p = self.page
        p.set_viewport_size({'width': 1280, 'height': 720})
        p.locator('#project-settings-action').evaluate('button => button.click()')
        positions = []
        for tab in ['app', 'game', 'hannes', 'project']:
            p.click('#settings-tab-' + tab)
            positions.append(p.locator('#project-settings-modal').bounding_box())
        self.assertEqual(positions, [positions[0]] * 4)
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
