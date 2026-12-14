"""Optional browser smoke checks; run from any directory with Playwright installed."""
import functools
import json
import os
import threading
import unittest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]

class BrowserSmoke(unittest.TestCase):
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
        expect(p.locator('#quick-toggle')).not_to_be_checked()
        expect(p.locator('#quick-toggle')).to_have_css('width','16px')
        expect(p.locator('#settings-panel-project select').first).to_have_css('height','32px')
        p.check('#quick-toggle')
        p.click('#project-settings-close')
        expect(p.locator('#quick-start')).to_be_visible()


    def test_snapshot_retention_and_export(self):
        p = self.page
        confirm = 'dialog[open] button[type=submit]'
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
        p.click(confirm)
        p.click(confirm)
        badge = p.locator('#snapshots-badge')
        expect(badge).to_have_text('0')
        p.click('#undo-action')
        expect(badge).to_have_text('1')
        p.click('#redo-action')
        expect(badge).to_have_text('0')
        p.set_input_files('#project-file',str(path))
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
                const pane = document.querySelector('#node-properties'), failures = [];
                const cases = listOperations().map(op=>[op.type,{}]);
                cases.push(['curve-remap',{mode:'anchors'}],['combine',{operation:'blend'}],
                    ['combine',{operation:'smoothstep'}],['remap',{mode:'manual'}],
                    ['stylized-material',{palette:'Custom',style:'Toon'}]);
                for (const [type,overrides] of cases) {
                    const node = {id:'probe',type,parameters:{...authoringParameters(type),...overrides}};
                    s.graph.nodes=[node]; s.selected=node.id;
                    renderNodeProperties(node.id,pane);
                    for (const d of pane.querySelectorAll('details')) d.open=true;
                    await Promise.resolve();
                    const bounds=pane.getBoundingClientRect();
                    const title=pane.querySelector('input[type=text]').getBoundingClientRect();
                    for (const el of pane.querySelectorAll('button,input,select,textarea,canvas')) {
                        if (!el.getClientRects().length) continue;
                        const r=el.getBoundingClientRect();
                        if(r.left<bounds.left-1 || r.right>title.right+1 || r.width<1)
                            failures.push([type,'bounds',el.outerHTML.slice(0,90)]);
                        if(el.matches('.property-reset') &&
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
        p.wait_for_function("""() => {
            const m=document.querySelector('#hannes-mascot .hannes-character').getBoundingClientRect();
            const r=document.querySelector('#node-properties').getBoundingClientRect();
            return m.right<=r.left || m.bottom<=r.top || m.left>=r.right || m.top>=r.bottom;
        }""",timeout=5000)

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
        p.click('.parameter-presets button:nth-child(2)')
        p.fill('dialog[open] input:visible','My valley')
        p.click('dialog[open] button[type=submit]')
        expect(p.locator('.parameter-presets select')).to_have_value('2')
        numeric = p.locator('#node-properties input[type=number]')
        original = numeric.nth(2).input_value()
        p.select_option('.parameter-presets select','1')
        p.click('.parameter-presets button:first-child')
        expect(numeric.nth(2)).to_have_value('8')
        expect(p.locator('.preset-changes')).to_have_text('Already applied')
        p.select_option('.parameter-presets select','2')
        p.click('.parameter-presets button:first-child')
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
        expect(p.locator('#nodes-layer > .graph-node')).to_have_count(4)
        expect(p.locator('#graph-status')).to_contain_text('Ready',timeout=20000)
        p.click('#snapshots-action')
        expect(p.locator('#snapshot-list')).to_contain_text('Ridges')
        expect(p.locator("#snapshots-badge")).to_have_text("1")

    def test_quick_start(self):
        p = self.page
        cards = p.locator('#quick-examples button')
        expect(cards).to_have_count(3)
        for i, count in enumerate([4, 5, 4]):
            cards.nth(i).click()
            expect(p.locator('#quick-start')).to_be_hidden()
            expect(p.locator('#nodes-layer > .graph-node')).to_have_count(count)
            expect(p.locator('#graph-status')).to_contain_text('Ready', timeout=20000)
            p.locator('#undo-action').click()
            expect(p.locator('#quick-start')).to_be_visible()
            expect(p.locator('#nodes-layer > .graph-node')).to_have_count(0)
        p.locator('#quick-lesson').click()
        expect(p.locator('#hannes-academy')).to_be_visible()
        expect(p.locator('#hannes-academy')).to_contain_text('Your First Terrain')
        p.locator('#hannes-academy [data-close]').click()
        p.locator('#quick-blank').click()
        expect(p.locator('#quick-start')).to_be_hidden()
        expect(p.locator('#workspace-actions-menu #quick-toggle')).to_have_count(0)
        p.click('#project-actions-menu summary')
        p.click('#project-settings-action')
        expect(p.locator('#settings-panel-project #quick-toggle')).not_to_be_checked()
        p.check('#quick-toggle')
        p.click('#project-settings-close')
        expect(p.locator('#quick-start')).to_be_visible()

    def test_palette_search(self):
        p = self.page
        search = p.locator('#node-palette-search')
        search.fill('erosion')
        results = p.locator('.node-search-results .node-palette-item')
        expect(results).to_have_count(5)
        expect(results.last).to_be_visible()
        results.first.locator('.node-favorite-toggle').click()
        expect(results).to_have_count(5)
        search.fill('erosion hydraulic')
        expect(results.first).to_contain_text('Hydraulic Erosion')
        search.press('Escape')
        expect(p.locator('.node-category[open] summary')).to_contain_text('Generators')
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
            const {openSimpleTextureExportDialog} = await import('/src/editor/export/dialogs/simple-texture-export.js');
            state.graph.nodes = ['noise', 'terrain-output-simple'].map(type =>
                ({id:type, type, parameters:authoringParameters(type)}));
            state.graph.connections = [{from:{node:'noise',output:'heightmap'},
                to:{node:'terrain-output-simple',input:'heightmap'}}];
            openSimpleTextureExportDialog('terrain-output-simple');
        }""")
        for kind in ['simple', 'project']:
            if kind == 'project':
                p.evaluate("""async () => {
                    const {editorState: state} = await import('/src/editor/app/state.js');
                    const {authoringParameters} = await import('/src/editor/project/terrain-resolution.js');
                    const {openProjectExportDialog} = await import('/src/editor/export/dialogs/project-export.js');
                    Object.assign(state.graph.nodes[1], {type:'output', parameters:authoringParameters('output')});
                    openProjectExportDialog('terrain-output-simple', 'heightmap');
                }""")
            panel = p.locator('.hannes-export-dialog')
            body = panel.locator('.hannes-export-body')
            buttons = panel.locator('.hannes-export-buttons button')
            expect(buttons).to_have_count(3)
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
        expect(self.page.locator('.graph-brand')).to_contain_text('v1.5.2 · Stable · Build 42.1.0.36')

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
        self.page.locator('#toggle-node-palette').click()
        expect(self.page.locator('#hannes-library-modal')).to_be_visible()
        self.page.locator('#hannes-library-close').click()
        expect(self.page.locator('#hannes-library-modal')).to_be_hidden()

    def test_learning_windows(self):
        for trigger, window in [('academy-open', 'hannes-academy'), ('node-handbook-open', 'hannes-node-handbook')]:
            self.page.locator('#' + trigger).click()
            expect(self.page.locator('#' + window)).to_be_visible()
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
