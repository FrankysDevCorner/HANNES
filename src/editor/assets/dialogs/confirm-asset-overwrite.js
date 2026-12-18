import { libraryConfirm } from '../../shared/dialogs/form-dialog.js';

export async function confirmAssetOverwrite(db, kind, name) {
  const matches = (await db.list()).filter(a => a.kind === kind &&
    String(a.name).trim().toLowerCase() === name.trim().toLowerCase());
  if (!matches.length) return {previous:null, cancelled:false};
  if (matches.length > 1) throw Error('Several assets have this name. Rename them in the Library or choose a new name.');
  const previous = matches[0];
  const accepted = await libraryConfirm('Overwrite asset',
    `Replace “${previous.name}” in the Library? Existing assigned images and saved projects remain unchanged.`, 'Overwrite');
  return {previous, cancelled:!accepted};
}
