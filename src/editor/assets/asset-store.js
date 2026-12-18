import { validateTextureSize, validateTextureDimensions } from './texture-policy.js';
import { makePbrAsset, pbrUsesImage } from './pbr-asset.js';
import { assetMetadata } from './asset-visual.js';
import { referencesAsset } from './asset-resolver.js';
// Content-addressed local assets. Original bytes are never resampled.
export const textureTypes = ['image/png', 'image/jpeg', 'image/webp'];
export async function prepareTexture(file, decode = async blob => {
  const bitmap = await createImageBitmap(blob);
  try {
    return { width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}) {
  if (!textureTypes.includes(file.type) || !file.size) throw new Error('Select a non-empty PNG, JPEG or WebP image.');
  validateTextureSize(file);
  const bytes = await file.arrayBuffer();
  const signature = new Uint8Array(bytes);
  const ascii = (start, end) => String.fromCharCode(...signature.slice(start, end));
  const valid = file.type === 'image/png' ? signature.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10' : file.type === 'image/jpeg' ? signature[0] === 255 && signature[1] === 216 && signature[2] === 255 : ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
  if (!valid) throw new Error('Image signature does not match its format.');
  const blob = new Blob([bytes], { type: file.type });
  const { width, height } = await decode(blob);
  validateTextureDimensions(width, height);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const id = 'sha256:' + Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
  return { id, kind: 'texture', name: file.name || 'Texture', mime: file.type, width, height, size: blob.size, createdAt: Date.now(), blob };
}
// Check names and the explicitly confirmed record in the write transaction.
function insertNamedSetup(store, done, asset, previous = null) {
  const name = asset.name.toLowerCase();
  const request = store.openCursor();
  request.onsuccess = () => {
    const cursor = request.result;
    if (!cursor) {
      if (previous) { done({error:'Setup changed or was deleted. Try again.'}); return; }
      store.add(asset); done({asset}); return;
    }
    const existing = cursor.value;
    if (existing.kind === asset.kind && String(existing.name).trim().toLowerCase() === name) {
      if (previous?.id === existing.id && previous.updatedAt === existing.updatedAt) {
        const replacement = {...asset, id:existing.id, createdAt:existing.createdAt};
        cursor.update(replacement); done({asset:replacement}); return;
      }
      done({error:'Name already exists. Choose a different name.'});
      return;
    }
    cursor.continue();
  };
}
export async function openAssetStore(factory = globalThis.indexedDB) {
  // Reuse existing stores in place to avoid duplicating large texture blobs.
  const previous = 'terraforge-assets';
  let name = previous;
  try {
    const names = (await factory.databases()).map(db => db.name);
    if (!names.includes(previous) || names.includes('hannes-assets')) name = 'hannes-assets';
  } catch {
    // Older browsers may not allow database enumeration.
  }
  return new Promise((resolve, reject) => {
    if (!factory) return reject(new Error('IndexedDB is unavailable.'));
    const request = factory.open(name, 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('collections')) db.createObjectStore('collections', { keyPath: 'id' });
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Asset database upgrade blocked. Close other HANNES tabs.'));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      const run = (mode, operation, storeName = 'assets') => new Promise((ok, fail) => {
        const tx = db.transaction(storeName, mode), store = tx.objectStore(storeName);
        let result;
        tx.oncomplete = () => ok(result);
        tx.onabort = () => fail(tx.error || new Error('Asset transaction aborted.'));
        operation(store, value => {
          result = value;
        });
      });
      resolve({
        list: () => run('readonly', (s, done) => {
          const r = s.getAll();
          r.onsuccess = () => done(r.result.map(({ blob, ...meta }) => meta));
        }),
        get: id => run('readonly', (s, done) => {
          const r = s.get(id);
          r.onsuccess = () => done(r.result);
        }),
        addPortable: assets => run('readwrite', (s, done) => {
          for (const asset of assets) s.add(asset);
          done(true);
        }),
        add: asset => run('readwrite', (s, done) => {
          const r = s.get(asset.id);
          r.onsuccess = () => {
            if (r.result) done(false); else {
              s.add(asset);
              done(true);
            }
          };
        }),
        updateMetadata: (id, metadata) => run('readwrite', (s, done) => {
          const r = s.get(id);
          r.onsuccess = () => {
            if (!r.result) return done(false);
            s.put({ ...r.result, ...assetMetadata(metadata) });
            done(true);
          };
        }),
        setThumbnail: (id, thumbnail) => run('readwrite', (s, done) => {
          const r = s.get(id);
          r.onsuccess = () => {
            if (!r.result) return done(false);
            s.put({ ...r.result, thumbnail });
            done(true);
          };
        }),
        savePbr: (values, previous = null, options = {}) => run('readwrite', (s, done) => {
          const r = s.getAll();
          r.onsuccess = () => {
            try {
              const current = previous && r.result.find(a => a.id === previous.id && a.kind === 'pbr');
              if (previous && !current) throw Error('Material no longer exists.');
              if (options.uniqueName) {
                if (previous && previous.updatedAt !== current.updatedAt) throw Error('Material changed. Reopen the editor.');
                if (r.result.some(a => a.kind === 'pbr' && a.id !== previous?.id && String(a.name).trim().toLowerCase() === String(values.name).trim().toLowerCase()))
                  throw Error('Name already exists. Choose a different name.');
              }
              const asset = makePbrAsset(values, r.result, previous);
              s.put(asset);
              done({ asset });
            } catch (e) {
              done({ error: e.message });
            }
          };
        }),
        // Validate first, then commit all generated images and their PBR set atomically.
        savePbrBundle: (values, images, options = {}) => run('readwrite', (s, done) => {
          const r = s.getAll();
          r.onsuccess = () => {
            const existing = new Map(r.result.map(record => [record.id, record]));
            const additions = [];
            let asset;
            try {
              for (const image of images) {
                if (image?.kind !== 'texture' || !image.id || !image.blob) throw Error('Invalid generated texture.');
                const old = existing.get(image.id);
                if (old && old.kind !== 'texture') throw Error('Asset conflict.');
                if (!old) {
                  existing.set(image.id, image);
                  additions.push(image);
                }
              }
              const matches = r.result.filter(a => a.kind === 'pbr' && String(a.name).trim().toLowerCase() === String(values.name).trim().toLowerCase());
              const previous = options.previous;
              if ((options.uniqueName || previous) && (previous ? matches.length !== 1 || matches[0].id !== previous.id || matches[0].updatedAt !== previous.updatedAt : matches.length))
                throw Error('A PBR Set with this name changed or already exists. Check the Library and try again.');
              asset = makePbrAsset(values, [...existing.values()], previous ? matches[0] : null);
            } catch (error) {
              done({ error: error.message });
              return;
            }
            for (const image of additions) s.add(image);
            if (options.previous) s.put(asset); else s.add(asset);
            done({ asset });
          };
        }),
        saveBiomeSetup: (name, setup, previous = null) => run('readwrite', (s, done) => {
          const title = String(name).trim();
          if (!title || !Array.isArray(setup?.biomes) || !setup.biomes.length) { done({error:'Enter a setup name and add a biome.'}); return; }
          const now = Date.now(), asset = {id:`biome-setup:${crypto.randomUUID()}`,kind:'biome-setup',name:title,setup:structuredClone(setup),previewColor:setup.biomes[0]?.color,createdAt:now,updatedAt:now};
          insertNamedSetup(s, done, asset, previous);
        }),
        saveMaterialPreset: (name, layers, previous = null) => run('readwrite', (s, done) => {
          const now = Date.now(), asset = { id: `preset:${crypto.randomUUID()}`, kind: 'preset', name: String(name).trim(), layers: structuredClone(layers), previewColor: layers[0]?.color || '#303b43', createdAt: now, updatedAt: now };
          if (!asset.name) {
            done({ error: 'Enter a preset name.' });
            return;
          }
          if (!asset.layers.length) {
            done({ error: 'Add a material layer before saving a preset.' });
            return;
          }
          insertNamedSetup(s, done, asset, previous);
        }),
        saveMaterialPresetBundle: (name, layers, assets = []) => run('readwrite', (s, done) => {
          const title = String(name).trim();
          if (!title) {
            done({ error: 'Enter a preset name.' });
            return;
          }
          if (!Array.isArray(layers) || !layers.length) {
            done({ error: 'Add a material layer before saving a preset.' });
            return;
          }
          const request = s.getAll();
          request.onsuccess = () => {
            try {
              const existing = new Map(request.result.map(item => [item.id, item]));
              let addedAssets = 0;
              for (const image of assets) {
                if (image?.kind !== 'texture' || !image.id || !image.blob) throw Error('Invalid texture in material package.');
                const old = existing.get(image.id);
                if (old && old.kind !== 'texture') throw Error(`Asset conflict: ${image.id}`);
              }
              for (const image of assets) if (!existing.has(image.id)) {
                s.add(image);
                existing.set(image.id, image);
                addedAssets++;
              }
              const now = Date.now(), asset = { id: `preset:${crypto.randomUUID()}`, kind: 'preset', name: title, layers: structuredClone(layers), previewColor: layers[0]?.color || '#303b43', createdAt: now, updatedAt: now };
              s.add(asset);
              done({ asset, addedAssets });
            } catch (error) {
              done({ error: error.message });
            }
          };
        }),
        remove: id => run('readwrite', (s, done) => {
          const r = s.getAll();
          r.onsuccess = () => {
            if (pbrUsesImage(r.result, id) || r.result.some(a => a.id !== id && referencesAsset(a, id))) {
              done(false);
              return;
            }
            s.delete(id);
            done(true);
          };
        }),
        listCollections: () => run('readonly', (s, done) => {
          const r = s.getAll();
          r.onsuccess = () => done(r.result);
        }, 'collections'),
        saveCollection: collection => run('readwrite', (s, done) => {
          s.put(collection);
          done(collection);
        }, 'collections'),
        removeCollection: id => run('readwrite', (s, done) => {
          s.delete(id);
          done(true);
        }, 'collections'),
        close: () => db.close()
      });
    };
  });
}
