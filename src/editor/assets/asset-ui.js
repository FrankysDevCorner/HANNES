import { exportPbrSet, importPbrSet } from './pbr-library-package.js';
import { readZipFiles } from '../export/shared/zip-export.js';
import { addWindowClose } from '../shared/dialogs/window-close.js';
import { planPbrImport } from './pbr-import.js';
import { editPbr } from './dialogs/pbr-asset-dialog.js';
import { libraryDialog, libraryConfirm } from "../shared/dialogs/form-dialog.js";
import { referencesAsset } from './asset-resolver.js';
import { openAssetStore, prepareTexture } from './asset-store.js';
import { makeThumbnail, selectAssets } from './asset-visual.js';
import { importMaterialPresetPackage, exportLibraryMaterialPreset } from './material-preset-package.js';
import { downloadBlob } from '../export/shared/download.js';
import { pbrFileStem } from '../export/materials/pbr-package.js';
let mainCategory = '', mainSort = 'name';
const el = (tag, text) => { const e = document.createElement(tag); if (text !== undefined)
    e.textContent = text; return e; };
const button = (text, fn) => { const b = el('button', text); b.type = 'button'; b.onclick = fn; return b; };
export async function renderAssets(pane, query = '', options = {}) {
    let kind = options.initialKind || '', category = options.compact ? '' : mainCategory, sort = options.compact ? 'name' : mainSort;
    const root = el('div');
    root.className = 'asset-browser';
    pane.append(root);
    const toolbar = el('div');
    toolbar.className = 'asset-browser-toolbar';
    const input = el('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'image/png,image/jpeg,image/webp';
    input.disabled = true;
    const status = el('p', 'Loading local assets');
    status.setAttribute('role', 'status');
    const filters = el('div');
    filters.className = 'asset-filters';
    const categories = el('select'), order = el('select');
    categories.setAttribute('aria-label', 'Asset category');
    order.setAttribute('aria-label', 'Sort assets');
    let typeFilter;
    for (const [v, t] of [['name', 'Name A–Z'], ['resolution', 'Resolution ↓'], ['date', 'Newest first']])
        order.add(new Option(t, v));
    order.value = sort;
    if (!options.compact)
        filters.append(categories, order);
    if (options.includePbr || options.includePresets) {
        const types = el("select");
        typeFilter = types;
        types.setAttribute("aria-label", "Asset type");
        for (const [v, t] of [["", "All assets"], ["texture", "Textures"], ["pbr", "PBR Sets"], ...(options.includePresets ? [["preset", "Material Presets"]] : [])])
            types.add(new Option(t, v));
        types.value = kind;
        types.onchange = () => { kind = types.value; if (kind !== 'texture' && collectionSelect) {
            selectedCollection = '';
            collectionSelect.value = '';
        } void task(refresh); };
        filters.append(types);
    }
    let collectionSelect, newCollectionButton, createPbrFromStudio, importImagesForStudio;
    let materialJsonInput, materialJsonButton;
    if (options.compact) {
        const search = el('input');
        search.type = 'search';
        search.placeholder = 'Search assets';
        search.setAttribute('aria-label', 'Search assets');
        toolbar.append(search);
        search.oninput = () => { query = search.value; if (db)
            void task(refresh); };
        if (options.selectionOnly) {
            collectionSelect = el('select');
            collectionSelect.setAttribute('aria-label', 'Texture set');
            collectionSelect.add(new Option('All assets', ''));
            collectionSelect.onchange = () => { selectedCollection = collectionSelect.value; kind = selectedCollection ? 'texture' : ''; if (typeFilter)
                typeFilter.value = kind; void task(refresh); };
            toolbar.append(collectionSelect);
            if (options.allowManage) {
                newCollectionButton = button('New Texture Set', () => void task(async () => { const value = await editAssetCollection(db, null); if (value) {
                    await db.saveCollection(value);
                    selectedCollection = value.id;
                    await refresh();
                } }));
                newCollectionButton.disabled = true;
                toolbar.append(newCollectionButton);
            }
            if (options.createPbr) {
                importImagesForStudio = button('Import Images', () => input.click());
                importImagesForStudio.disabled = true;
                toolbar.append(importImagesForStudio);
                createPbrFromStudio = button('New PBR Set', () => void task(async () => {
                    const record = await editPbr(db);
                    if (!record)
                        return;
                    await refresh();
                    const select = options.captureSelection?.();
                    if (select)
                        await select(record);
                    options.onSelected?.(record);
                }));
                createPbrFromStudio.disabled = true;
                toolbar.append(createPbrFromStudio);
            }
        }
        root.append(toolbar);
    }
    if (options.allowJsonImport && !options.compact) {
        materialJsonInput = el('input');
        materialJsonInput.type = 'file';
        materialJsonInput.accept = '.json,.zip,application/json,application/zip';
        materialJsonInput.hidden = true;
        materialJsonButton = button('Import JSON / ZIP', () => materialJsonInput.click());
        materialJsonButton.disabled = true;
        materialJsonButton.title = 'Import a HANNES Material Preset package with JSON manifest and separate image files';
        const importControl = el('div');
        importControl.id = 'assets-import-json-control';
        importControl.append(materialJsonButton, materialJsonInput);
        (options.actionHost || toolbar).append(importControl);
        if (!options.actionHost)
            root.append(toolbar);
    }
    const list = el('div');
    list.className = options.listLayout ? 'asset-grid asset-library-list' : 'asset-grid';
    if (options.allowManage && !options.selectionOnly)
        root.append(input);
    else if (options.selectionOnly && options.allowManage && options.createPbr) {
        input.hidden = true;
        root.append(input);
    }
    const createPbr = button('Create PBR Set', () => task(async () => { if (await editPbr(db))
        await refresh(); }));
    createPbr.disabled = true;
    if (options.allowManage && options.includePbr && !options.compact)
        root.append(createPbr);
    const pbrInput = el('input');
    pbrInput.type = 'file';
    pbrInput.multiple = true;
    pbrInput.accept = input.accept;
    pbrInput.hidden = true;
    const importPbr = button('Import PBR Set', () => pbrInput.click());
    importPbr.disabled = true;
    if (options.allowManage && options.includePbr && !options.compact)
        root.append(importPbr, pbrInput);
    if (options.filterHost)
        options.filterHost.append(filters);
    else
        root.append(filters);
    root.append(status, list);
    let db, active = 0, detached = false, revision = 0, collections = [], selectedCollection = '';
    const urls = new Set();
    const release = () => { for (const url of urls)
        URL.revokeObjectURL(url); urls.clear(); };
    const onAssetsChanged = e => { if (!db || detached)
        return; if (e.detail?.kind === 'pbr' && !options.compact && !options.select) {
        kind = 'pbr';
        category = '';
        if (typeFilter)
            typeFilter.value = kind;
    } void task(refresh); };
    document.addEventListener('hannes-assets-changed', onAssetsChanged);
    const cleanup = () => { document.removeEventListener('hannes-assets-changed', onAssetsChanged); detached = true; release(); if (!active)
        db?.close(); };
    const observer = new MutationObserver(() => { if (!root.isConnected) {
        observer.disconnect();
        cleanup();
    } });
    observer.observe(document.body, { childList: true, subtree: true });
    const urlFor = blob => { const url = URL.createObjectURL(blob); urls.add(url); return url; };
    async function task(fn) { active++; try {
        await fn();
    }
    catch (e) {
        if (!detached)
            status.textContent = e.message;
    }
    finally {
        active--;
        if (detached && !active)
            db?.close();
    } }
    const makeSelectable = (card, a, kindLabel) => { if (!options.select)
        return; card.classList.add('asset-card-selectable'); card.setAttribute('role', 'button'); card.tabIndex = 0; const choose = () => void task(async () => { const record = await db.get(a.id); if (!record)
        throw Error(`${kindLabel} no longer exists.`); if (!detached)
        await options.select(record); }); card.onclick = e => { if (e.target.closest('button'))
        return; choose(); }; card.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        choose();
    } }; };
    if (materialJsonInput)
        materialJsonInput.onchange = () => void task(async () => {
            const file = materialJsonInput.files?.[0];
            materialJsonInput.value = '';
            if (!file)
                return;
            if (file.size > 130 * 1024 * 1024)
                throw Error('Material package exceeds 130 MiB.');
            if (/\.zip$/i.test(file.name)) {
                const entries = await readZipFiles(await file.arrayBuffer());
                if (entries.has('pbr.json')) {
                    const record = await importPbrSet(entries, db);
                    kind = 'pbr';
                    category = '';
                    if (typeFilter)
                        typeFilter.value = kind;
                    await refresh();
                    status.textContent = `Imported PBR Set “${record.name}”.`;
                    return;
                }
            }
            const selectedCategory = ({ texture: 'textures', pbr: 'pbr-sets', preset: 'material-presets' })[kind] || '';
            const imported = await importMaterialPresetPackage(file, selectedCategory);
            const result = await db.saveMaterialPresetBundle(imported.name, imported.layers, imported.assets);
            if (result.error)
                throw Error(result.error);
            kind = 'preset';
            if (typeFilter)
                typeFilter.value = kind;
            await refresh();
            status.textContent = `Imported material setup “${result.asset.name}” · ${result.asset.layers.length} layers · ${result.addedAssets} textures added.`;
        });
    // Only the main Library uses template-style rows; studio pickers retain their grids.
    function appendAsset(card, a) {
        if (options.listLayout && !options.select) {
            card.append(button('Delete', () => void task(async () => {
                if (!await libraryConfirm('Delete asset', `Delete “${a.name}” from local assets? Other saved projects may still need it.`, 'Delete') || detached)
                    return;
                if (options.inUse?.(a.id))
                    throw Error("Asset is used by the current project.");
                if ((await db.list()).some(other => other.id !== a.id && referencesAsset(other, a.id)))
                    throw Error("Asset is used by another library asset.");
                if (!await db.remove(a.id))
                    throw Error("Image is used by a PBR asset.");
                await refresh();
            })));
        }
        if (options.listLayout) {
            card.classList.add('library-entry', 'asset-library-row');
            const preview = card.querySelector('.asset-preview');
            const info = el('div');
            info.className = 'asset-library-info';
            const actions = el('div');
            actions.className = 'library-actions asset-library-actions';
            for (const child of [...card.children]) {
                if (child === preview)
                    continue;
                if (child.matches('button'))
                    actions.append(child);
                else if (child.classList.contains('asset-actions')) {
                    actions.append(...child.children);
                    child.remove();
                }
                else
                    info.append(child);
            }
            card.replaceChildren(preview, info, actions);
            if (!actions.childElementCount)
                actions.hidden = true;
        }
        list.append(card);
    }
    async function refresh() {
        const rev = ++revision;
        const all = await db.list();
        collections = options.selectionOnly ? await db.listCollections() : [];
        if (detached || rev !== revision)
            return;
        if (collectionSelect) {
            if (!collections.some(c => c.id === selectedCollection))
                selectedCollection = '';
            collectionSelect.replaceChildren(new Option('All assets', ''), ...collections.map(c => new Option(`${c.name} · ${c.assetIds.length}`, c.id)));
            collectionSelect.value = selectedCollection;
            if (newCollectionButton)
                newCollectionButton.disabled = false;
        }
        const assets = all.filter(a => (a.kind === 'preset' ? !!options.includePresets : (options.includePbr || !options.compact && !options.select || a.kind !== 'pbr')) && (!selectedCollection || a.kind === 'texture' && collections.find(c => c.id === selectedCollection)?.assetIds.includes(a.id)));
        if (detached || rev !== revision)
            return;
        release();
        list.replaceChildren();
        const cats = [...new Set(assets.map(a => a.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
        categories.replaceChildren(new Option('All categories', ''), ...cats.map(c => new Option(c, c)));
        if (!cats.includes(category))
            category = '';
        categories.value = category;
        const visible = selectAssets(assets.filter(a => !kind || a.kind === kind), query, category, sort);
        const total = assets.reduce((n, a) => n + (Number(a.size) || 0) + (a.thumbnail?.size || 0), 0);
        status.textContent = `${visible.length} / ${assets.length} assets · ${(total / 1048576).toFixed(2)} MiB (files + thumbnails)`;
        for (const a of visible) {
            if (a.kind === 'preset' && options.includePresets) {
                const count = a.layers?.length || (a.layer ? 1 : 0), firstLayer = a.layers?.[0] || a.layer;
                const card = el('article');
                card.className = 'asset-card';
                const preview = el('div');
                preview.className = 'asset-preview preset-preview';
                preview.style.background = a.previewColor || firstLayer?.color || '#303b43';
                preview.textContent = 'Material';
                card.append(preview, el('strong', a.name), el('small', `Material Preset · ${count} layers`));
                makeSelectable(card, a, 'Material preset');
                if (!options.compact && !options.select) {
                    const exportButton = button('Export ZIP', () => void task(async () => {
                        exportButton.disabled = true;
                        try {
                            const record = await db.get(a.id);
                            const bytes = await exportLibraryMaterialPreset(record, db);
                            if (detached)
                                return;
                            downloadBlob(bytes, `${pbrFileStem(record.name)}_Material.zip`, 60000);
                            status.textContent = `Exported material preset “${record.name}”.`;
                        }
                        finally {
                            exportButton.disabled = false;
                        }
                    }));
                    exportButton.title = 'Export portable material preset with its textures';
                    card.append(exportButton);
                }
                if (options.allowManage && !options.compact) {
                    card.append(button('Rename', async () => { const values = await libraryDialog('Edit Material Preset', [{ key: 'name', label: 'Name', value: a.name, required: true }], 'Save changes'); if (values && !detached) {
                        await db.updateMetadata(a.id, values);
                        await refresh();
                    } }));
                    card.append(button('Delete', () => task(async () => { if (await libraryConfirm('Delete material preset', `Delete “${a.name}”?`, 'Delete')) {
                        await db.remove(a.id);
                        await refresh();
                    } })));
                }
                appendAsset(card, a);
                continue;
            }
            if (a.kind === 'pbr') {
                const card = el('article');
                card.className = 'asset-card';
                const preview = el('div');
                preview.className = 'asset-preview';
                const thumb = assets.find(x => x.id === a.channels?.albedo)?.thumbnail;
                if (thumb) {
                    const img = el('img');
                    img.alt = a.name;
                    img.loading = 'lazy';
                    img.src = urlFor(thumb);
                    preview.append(img);
                }
                else
                    preview.textContent = 'PBR';
                card.append(preview, el('strong', a.name), el('small', 'PBR Set · ' + Object.keys(a.channels || {}).length + ' channels'));
                makeSelectable(card, a, 'PBR Set');
                if (!options.compact && !options.select) {
                    const exportButton = button('Export ZIP', () => void task(async () => { exportButton.disabled = true; try {
                        const record = await db.get(a.id);
                        const zip = await exportPbrSet(record, db);
                        if (!detached) {
                            downloadBlob(zip, `${pbrFileStem(record.name)}_PBR.zip`, 60000);
                            status.textContent = `Exported PBR Set “${record.name}”.`;
                        }
                    }
                    finally {
                        exportButton.disabled = false;
                    } }));
                    card.append(exportButton);
                }
                if (options.allowManage && !options.compact) {
                    card.append(button('Edit', () => task(async () => { if (await editPbr(db, a))
                        await refresh(); })));
                    card.append(button('Delete', () => task(async () => { if (await libraryConfirm('Delete PBR Set', `Delete “${a.name}”? Individual textures are retained.`, 'Delete')) {
                        await db.remove(a.id);
                        await refresh();
                    } })));
                }
                appendAsset(card, a);
                continue;
            }
            const card = el('article');
            card.className = 'asset-card';
            const img = el('img');
            img.alt = a.name;
            img.loading = 'lazy';
            if (a.thumbnail)
                img.src = urlFor(a.thumbnail);
            const showPreview = () => task(async () => {
                const record = await db.get(a.id);
                if (!record || detached)
                    return;
                const dialog = el('dialog');
                dialog.className = 'asset-detail';
                const full = el('img');
                full.alt = a.name;
                const url = URL.createObjectURL(record.blob);
                full.src = url;
                const actions = el('footer');
                actions.className = 'hannes-dialog-actions';
                actions.append(button('Close', () => dialog.close()));
                dialog.setAttribute('aria-label', a.name);
                dialog.append(el('h3', a.name), full, el('p', `${a.width} × ${a.height} · ${a.mime} · ${(a.size / 1024).toFixed(1)} KiB`), actions);
                addWindowClose(dialog.querySelector('h3'), actions.querySelector('button'));
                dialog.addEventListener('close', () => { URL.revokeObjectURL(url); dialog.remove(); }, { once: true });
                document.body.append(dialog);
                dialog.showModal();
            });
            const preview = options.select ? el('div') : button('', showPreview);
            preview.className = 'asset-preview';
            preview.setAttribute('aria-label', options.select ? `Select ${a.name}` : `Preview ${a.name}`);
            if (a.thumbnail)
                preview.append(img);
            else
                preview.textContent = 'No preview';
            const title = el('strong', a.name), meta = el('small', `${a.width} × ${a.height} · ${a.category || 'Uncategorized'}`), tags = el('small', (a.tags || []).join(', '));
            const actions = el('div');
            actions.className = 'asset-actions';
            const choose = () => task(async () => { const select = options.captureSelection?.() || options.select; const record = await db.get(a.id); if (!record)
                throw Error('Asset no longer exists.'); if (!detached) {
                await select(record);
                options.onSelected?.(record);
            } });
            if (options.selectionOnly) {
                card.dataset.assetId = a.id;
                preview.onclick = choose;
                preview.setAttribute('aria-label', `Assign ${a.name}`);
                card.onclick = e => { if (!preview.contains(e.target))
                    choose(); };
                card.classList.toggle('assigned', options.selectedId?.() === a.id);
            }
            else if (options.select)
                makeSelectable(card, a, 'Asset');
            if (options.allowManage && !options.compact)
                actions.append(button('Edit', async () => { const values = await libraryDialog('Edit Asset', [{ key: 'name', label: 'Name', value: a.name, required: true }, { key: 'category', label: 'Category', value: a.category }, { key: 'tags', label: 'Tags (comma separated)', value: (a.tags || []).join(', ') }], 'Save changes'); if (values && !detached)
                    void task(async () => { await db.updateMetadata(a.id, values); await refresh(); }); }), button('Delete', async () => { if (await libraryConfirm('Delete asset', `Delete ${a.name} from local assets?`, 'Delete') && !detached)
                    void task(async () => { if (options.inUse?.(a.id))
                        throw Error("Asset is used by the current project."); if (!await db.remove(a.id))
                        throw Error("Image is used by a PBR asset."); await refresh(); }); }));
            if (a.kind === 'texture' && !options.compact && !options.select && !options.selectionOnly) {
                const exportButton = button('Export Image', () => void task(async () => {
                    exportButton.disabled = true;
                    try {
                        const record = await db.get(a.id);
                        if (!record?.blob?.size)
                            throw Error('Texture image is missing.');
                        const mime = record.blob.type || record.mime;
                        const ext = ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' })[mime];
                        if (!ext)
                            throw Error('Unsupported texture format.');
                        const stem = String(record.name || 'Texture').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim() || 'Texture';
                        const name = (mime === 'image/jpeg' ? /\.jpe?g$/i : new RegExp('\\.' + ext + '$', 'i')).test(stem) ? stem : stem.replace(/\.(png|jpe?g|webp)$/i, '') + '.' + ext;
                        if (!detached) {
                            downloadBlob(record.blob, name, 60000);
                            status.textContent = `Exported texture “${record.name}”.`;
                        }
                    }
                    finally {
                        exportButton.disabled = false;
                    }
                }));
                actions.append(exportButton);
            }
            if (options.compact) {
                card.draggable = true;
                card.ondragstart = e => { e.dataTransfer.setData('application/x-hannes-asset', a.id); e.dataTransfer.effectAllowed = 'copy'; };
            }
            card.append(preview, title, meta, tags, actions);
            appendAsset(card, a);
        }
    }
    categories.onchange = () => { category = categories.value; if (!options.compact)
        mainCategory = category; void task(refresh); };
    order.onchange = () => { sort = order.value; if (!options.compact)
        mainSort = sort; void task(refresh); };
    await task(async () => { db = await openAssetStore(); if (detached)
        return; await refresh(); input.disabled = false; createPbr.disabled = false; importPbr.disabled = false; if (createPbrFromStudio)
        createPbrFromStudio.disabled = false; if (importImagesForStudio)
        importImagesForStudio.disabled = false; if (materialJsonButton)
        materialJsonButton.disabled = false; for (const a of await db.list()) {
        if (detached)
            break;
        if (a.kind !== 'pbr' && !a.thumbnail) {
            try {
                const record = await db.get(a.id);
                if (record)
                    await db.setThumbnail(a.id, await makeThumbnail(record.blob));
            }
            catch (e) {
                console.warn('Asset thumbnail:', e);
            }
        }
    } await refresh(); });
    pbrInput.onchange = () => void task(async () => {
        const files = Array.from(pbrInput.files);
        pbrInput.value = '';
        if (!files.length)
            return;
        importPbr.disabled = true;
        const entries = [], errors = [];
        try {
            for (const file of files) {
                try {
                    const a = await prepareTexture(file);
                    try {
                        a.thumbnail = await makeThumbnail(a.blob);
                    }
                    catch (e) {
                        errors.push(`${file.name}: thumbnail ${e.message}`);
                    }
                    await db.add(a);
                    entries.push({ id: a.id, name: file.name });
                }
                catch (e) {
                    errors.push(`${file.name}: ${e.message}`);
                }
            }
            if (detached)
                return;
            await refresh();
            if (!entries.length) {
                status.textContent = errors.join(' · ');
                return;
            }
            const draft = planPbrImport(entries);
            draft.warnings.push(...errors, 'Imported individual images remain in the library even if you cancel.');
            await editPbr(db, null, draft);
            await refresh();
        }
        finally {
            importPbr.disabled = false;
        }
    });
    input.onchange = () => void task(async () => { input.disabled = true; let added = 0, duplicates = 0; const errors = []; try {
        for (const file of input.files) {
            try {
                const a = await prepareTexture(file);
                try {
                    a.thumbnail = await makeThumbnail(a.blob);
                }
                catch (e) {
                    errors.push(`${file.name}: thumbnail ${e.message}`);
                }
                if (await db.add(a))
                    added++;
                else
                    duplicates++;
            }
            catch (e) {
                errors.push(`${file.name}: ${e.message}`);
            }
        }
        await refresh();
        if (!detached)
            status.textContent += ` · Imported: ${added}; duplicates: ${duplicates}. ${errors.join('; ')}`;
    }
    finally {
        input.value = '';
        input.disabled = false;
    } });
}
function editAssetCollection(db, existing) {
    return (async () => {
        const assets = (await db.list()).filter(a => a.kind !== 'pbr').sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true }));
        return new Promise(resolve => {
            const dialog = el('dialog');
            dialog.className = 'hannes-library-dialog library-form-dialog asset-collection-dialog';
            const header = el('header', existing ? 'Edit texture set' : 'Create texture set');
            const close = button('×', () => dialog.close());
            close.className = 'asset-collection-close';
            close.setAttribute('aria-label', 'Close');
            header.append(close);
            const form = el('form');
            form.className = 'hannes-template-form';
            const nameLabel = el('label', 'Texture set name');
            const name = el('input');
            name.required = true;
            name.maxLength = 64;
            name.value = existing?.name || '';
            nameLabel.append(name);
            const help = el('p', `${assets.length} available textures. Select the images that belong together.`);
            help.className = 'hint';
            const picker = el('div');
            picker.className = 'asset-collection-picker';
            const selected = new Set(existing?.assetIds || []);
            for (const asset of assets) {
                const row = el('label');
                row.className = 'asset-collection-option';
                const checkbox = el('input');
                checkbox.type = 'checkbox';
                checkbox.value = asset.id;
                checkbox.checked = selected.has(asset.id);
                const text = el('span', asset.name);
                const detail = el('small', `${asset.width} × ${asset.height}`);
                row.append(checkbox, text, detail);
                picker.append(row);
            }
            if (!assets.length)
                picker.append(el('p', 'No textures available yet. Import images into the asset library first.'));
            const actions = el('div');
            actions.className = 'hannes-template-actions';
            const cancel = button('Cancel', () => dialog.close()), save = el('button', 'Save set');
            save.type = 'submit';
            save.className = 'hannes-action-primary';
            save.disabled = !assets.length;
            actions.append(cancel, save);
            form.append(nameLabel, help, picker, actions);
            dialog.setAttribute('aria-label', header.firstChild.textContent);
            dialog.append(header, form);
            let value = null;
            form.onsubmit = e => { e.preventDefault(); const assetIds = [...picker.querySelectorAll('input[type=checkbox]:checked')].map(input => input.value); if (!assetIds.length) {
                help.textContent = 'Select at least one texture.';
                return;
            } value = { id: existing?.id || `collection:${crypto.randomUUID()}`, name: name.value.trim(), assetIds, updatedAt: Date.now(), createdAt: existing?.createdAt || Date.now() }; if (!value.name) {
                name.focus();
                return;
            } dialog.close(); };
            dialog.addEventListener('close', () => { dialog.remove(); resolve(value); }, { once: true });
            document.body.append(dialog);
            dialog.showModal();
            name.focus();
        });
    })();
}
